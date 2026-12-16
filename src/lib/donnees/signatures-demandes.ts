import "server-only";

import { and, asc, eq, inArray, or, type SQL } from "drizzle-orm";
import { DEMANDES_EN_ATTENTE_MAX, NIVEAUX_SIGNATURE } from "@/lib/constantes";
import { resoudreEtape, type EtapeCircuit, type TypeSignataire } from "@/lib/metier/circuits";
import { comptesAPrevenir, droitDeSigner, suiteDeLaDecision, type Validateur } from "@/lib/metier/demandes-conges";
import type { DonneesDecision } from "@/lib/validation/demande-conge";
import type { DemandeConge } from "@/types";
import { enregistrerAbsencesDans } from "./absences";
import { obtenirBase } from "./base";
import { completerDemandes, requeteDemandes } from "./demandes-conges";
import { demandesConges, employes, etapesDemandes, evenements, validationsDemandes } from "./schema";
import { contexteDeLUnite, lireOrganisation, listerRemplacementsDuJour, listerSuperAdmins, type Organisation } from "./signataires";

/**
 * Étapes en cours que ce compte peut signer (même règle que `droitDeSigner`, traduite en filtre) :
 * pour chaque niveau N+k, les unités dont il est (ou remplace) le N+k, et les étapes qui le nomment.
 * Pour un super administrateur ou son remplaçant, les étapes sans titulaire s'ajoutent : elles ne se
 * traduisent pas en filtre, le tri se fait après coup (`listerDemandesAValider`).
 */
function etapesSignables(validateur: Validateur, organisation: Organisation): SQL | undefined {
  if (signeSansTitulaire(validateur)) return undefined;
  const signe = (etape: EtapeCircuit, uniteId: string) => droitDeSigner(resoudreEtape(etape, contexteDeLUnite(organisation, uniteId).signataires, organisation.comptesActifs), validateur) !== null;
  const comptesSignes = [validateur.id, ...validateur.remplaces.map(({ id }) => id)];
  return or(
    ...NIVEAUX_SIGNATURE.map((niveau) => {
      const signataire = `n${niveau}` as TypeSignataire;
      const unites = organisation.unites.filter(({ id }) => signe({ signataire, compteId: null, estObligatoire: true }, id)).map(({ id }) => id);
      return unites.length > 0 ? and(eq(etapesDemandes.signataire, signataire), inArray(employes.departementId, unites)) : undefined;
    }),
    and(eq(etapesDemandes.signataire, "compte"), inArray(etapesDemandes.compteId, comptesSignes)),
  );
}

/** Super administrateur, ou son remplaçant du jour : il signe aussi les étapes sans titulaire. */
const signeSansTitulaire = (validateur: Validateur) => validateur.estSuperAdmin || validateur.remplaces.some(({ estSuperAdmin }) => estSuperAdmin);

/** Demandes qui attendent la signature de ce compte, les plus anciennes d'abord. */
export async function listerDemandesAValider(validateur: Validateur, limite: number): Promise<DemandeConge[]> {
  const organisation = await lireOrganisation();
  const lignes = await requeteDemandes()
    .innerJoin(etapesDemandes, and(eq(etapesDemandes.demandeId, demandesConges.id), eq(etapesDemandes.ordre, demandesConges.niveau)))
    .where(and(eq(demandesConges.statut, "en_attente"), etapesSignables(validateur, organisation)))
    .orderBy(asc(demandesConges.creeLe))
    .limit(signeSansTitulaire(validateur) ? DEMANDES_EN_ATTENTE_MAX : limite);
  const demandes = await completerDemandes(lignes, organisation);
  if (!signeSansTitulaire(validateur)) return demandes;
  // Étapes sans titulaire (compteId vide), et celles dont il est, ou remplace, le titulaire.
  const comptesSignes = [validateur.id, ...validateur.remplaces.map(({ id }) => id)];
  return demandes
    .filter(({ etapes }) => etapes.some((etape) => etape.etat === "en_cours" && (etape.compteId === null || comptesSignes.includes(etape.compteId))))
    .slice(0, limite);
}

export type ResultatDecision =
  | { ok: true; niveau: number; estFinale: boolean; employeId: string; employeNom: string; code: string; debut: string; fin: string }
  | { ok: false; erreur: "introuvable" | "deja_traitee" | "etape_interdite" | "chevauchement" | "solde_insuffisant" | "evenement" };

/**
 * Décision d'un signataire à l'étape que la demande attend, dans une transaction qui verrouille la
 * demande. Accordée à la dernière étape, elle devient une saisie d'événement (mêmes contrôles que
 * Saisie des événements : chevauchement, solde bloquant) ; si cette saisie est refusée, rien n'est écrit.
 */
export async function deciderDemande({ id, niveau, decision, motif }: DonneesDecision, validateur: Validateur & { nom: string }): Promise<ResultatDecision> {
  const organisation = await lireOrganisation();
  return obtenirBase().transaction(async (transaction) => {
    const [demande] = await transaction
      .select({ employeId: demandesConges.employeId, departementId: employes.departementId, evenementId: demandesConges.evenementId, debut: demandesConges.dateDebut, fin: demandesConges.dateFin, remarque: demandesConges.remarque, statut: demandesConges.statut, niveau: demandesConges.niveau, code: evenements.code, prenom: employes.prenom, nom: employes.nom })
      .from(demandesConges)
      .innerJoin(evenements, eq(evenements.id, demandesConges.evenementId))
      .innerJoin(employes, eq(employes.id, demandesConges.employeId))
      .where(eq(demandesConges.id, id))
      .for("update", { of: demandesConges });
    if (!demande) return { ok: false, erreur: "introuvable" };
    // Étape déjà signée depuis l'affichage (double clic, autre onglet) : jamais deux signatures d'un seul geste.
    if (demande.niveau !== niveau || demande.statut !== "en_attente") return { ok: false, erreur: "deja_traitee" };
    const etapes = await transaction
      .select({ signataire: etapesDemandes.signataire, compteId: etapesDemandes.compteId, estObligatoire: etapesDemandes.estObligatoire })
      .from(etapesDemandes)
      .where(eq(etapesDemandes.demandeId, id))
      .orderBy(asc(etapesDemandes.ordre));
    const suite = suiteDeLaDecision(
      { statut: "en_attente", niveau },
      etapes.map((etape) => ({ ...etape, signataire: etape.signataire as TypeSignataire })),
      decision,
      contexteDeLUnite(organisation, demande.departementId),
      validateur,
    );
    if (!suite.ok) return suite;

    let absenceId: string | null = null;
    if (suite.estFinale) {
      const saisie = await enregistrerAbsencesDans(
        transaction,
        { employeIds: [demande.employeId], evenementId: demande.evenementId, remarque: demande.remarque, saisie: { debut: demande.debut, fin: demande.fin, debutMinutes: null, finMinutes: null } },
        validateur.id,
      );
      if (!saisie.ok) return { ok: false, erreur: saisie.erreur === "chevauchement" || saisie.erreur === "solde_insuffisant" ? saisie.erreur : "evenement" };
      absenceId = saisie.ids[0] ?? null;
    }
    await transaction.insert(validationsDemandes).values({ demandeId: id, niveau, decision, motif: decision === "refusee" ? motif : null, validePar: validateur.id, valideParNom: validateur.nom, pourNom: suite.pour });
    await transaction.update(demandesConges).set({ statut: suite.statut, niveau: suite.niveau, absenceId }).where(eq(demandesConges.id, id));
    return { ok: true, niveau, estFinale: suite.estFinale, employeId: demande.employeId, employeNom: `${demande.prenom} ${demande.nom}`, code: demande.code, debut: demande.debut, fin: demande.fin };
  });
}

/** Comptes à prévenir que cette demande attend leur signature (aucun si elle n'attend plus rien). */
export async function lireAttenteDeSignature(demandeId: string): Promise<string[]> {
  const [[demande], organisation] = await Promise.all([
    obtenirBase()
      .select({ departementId: employes.departementId, signataire: etapesDemandes.signataire, compteId: etapesDemandes.compteId, estObligatoire: etapesDemandes.estObligatoire })
      .from(demandesConges)
      .innerJoin(employes, eq(employes.id, demandesConges.employeId))
      .innerJoin(etapesDemandes, and(eq(etapesDemandes.demandeId, demandesConges.id), eq(etapesDemandes.ordre, demandesConges.niveau)))
      .where(and(eq(demandesConges.id, demandeId), eq(demandesConges.statut, "en_attente"))),
    lireOrganisation(),
  ]);
  if (!demande) return [];
  const { departementId, signataire, ...etape } = demande;
  const { signataires, comptesActifs } = contexteDeLUnite(organisation, departementId);
  const [superAdmins, remplacementsDuJour] = await Promise.all([listerSuperAdmins(), listerRemplacementsDuJour()]);
  return comptesAPrevenir(resoudreEtape({ ...etape, signataire: signataire as TypeSignataire }, signataires, comptesActifs), superAdmins, remplacementsDuJour);
}
