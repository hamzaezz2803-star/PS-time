import "server-only";

import { and, asc, count, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { suiteDeLaDecision, type NiveauValidation } from "@/lib/metier/demandes-conges";
import type { Droits } from "@/lib/metier/droits";
import type { DonneesDecision, DonneesDemande } from "@/lib/validation/demande-conge";
import type { DemandeConge } from "@/types";
import { enregistrerAbsencesDans } from "./absences";
import { obtenirBase } from "./base";
import { employesAuSoldeInsuffisant } from "./droits-conges-soldes";
import { demandesConges, employes, evenements, evenementsEmployes, utilisateurs, validationsDemandes } from "./schema";

const COLONNES_DEMANDE = {
  id: demandesConges.id,
  employeId: demandesConges.employeId,
  prenom: employes.prenom,
  nom: employes.nom,
  matricule: employes.matricule,
  evenementCode: evenements.code,
  evenementNom: evenements.nom,
  debut: demandesConges.dateDebut,
  fin: demandesConges.dateFin,
  remarque: demandesConges.remarque,
  statut: demandesConges.statut,
  niveau: demandesConges.niveau,
  creeParNom: utilisateurs.nom,
  creeLe: demandesConges.creeLe,
};

type LigneDemande = Omit<DemandeConge, "statut" | "validations"> & { statut: string };

/** Ajoute à chaque demande ses décisions, dans l'ordre des niveaux. */
async function avecValidations(lignes: LigneDemande[]): Promise<DemandeConge[]> {
  if (lignes.length === 0) return [];
  const decisions = await obtenirBase()
    .select({ demandeId: validationsDemandes.demandeId, niveau: validationsDemandes.niveau, decision: validationsDemandes.decision, motif: validationsDemandes.motif, nom: validationsDemandes.valideParNom, le: validationsDemandes.creeLe })
    .from(validationsDemandes)
    .where(inArray(validationsDemandes.demandeId, lignes.map(({ id }) => id)))
    .orderBy(asc(validationsDemandes.niveau));
  return lignes.map((ligne) => ({
    ...ligne,
    statut: ligne.statut === "validee" || ligne.statut === "refusee" ? ligne.statut : "en_attente",
    validations: decisions.filter(({ demandeId }) => demandeId === ligne.id).map(({ niveau, decision, motif, nom, le }) => ({ niveau, motif, nom, le, estAccord: decision === "validee" })),
  }));
}

const requeteDemandes = () =>
  obtenirBase()
    .select(COLONNES_DEMANDE)
    .from(demandesConges)
    .innerJoin(employes, eq(employes.id, demandesConges.employeId))
    .innerJoin(evenements, eq(evenements.id, demandesConges.evenementId))
    .leftJoin(utilisateurs, eq(utilisateurs.id, demandesConges.creePar));

/** Une page des demandes, de la plus récente à la plus ancienne. */
export async function listerDemandes(page: number, parPage: number): Promise<DemandeConge[]> {
  const lignes = await requeteDemandes()
    .orderBy(desc(demandesConges.creeLe))
    .limit(parPage)
    .offset((page - 1) * parPage);
  return avecValidations(lignes);
}

export async function compterDemandes(): Promise<number> {
  const [resultat] = await obtenirBase().select({ total: count() }).from(demandesConges);
  return resultat?.total ?? 0;
}

/** Demandes en attente aux niveaux donnés, les plus anciennes d'abord (200 au plus). */
export async function listerDemandesAValider(niveaux: NiveauValidation[], limite: number): Promise<DemandeConge[]> {
  if (niveaux.length === 0) return [];
  const lignes = await requeteDemandes()
    .where(and(eq(demandesConges.statut, "en_attente"), inArray(demandesConges.niveau, niveaux)))
    .orderBy(asc(demandesConges.creeLe))
    .limit(limite);
  return avecValidations(lignes);
}

export type ResultatDemande = { ok: true; employeNom: string; code: string } | { ok: false; erreur: "employe" | "evenement" | "chevauchement" | "solde_insuffisant" };

/**
 * Enregistre une demande en attente du niveau 1. Refusée si une demande en cours ou validée, ou une
 * saisie du même événement touche déjà ces jours, ou si le droit aux congés bloquant serait dépassé.
 * Transaction qui verrouille l'employé : deux demandes simultanées ne se chevauchent pas.
 */
export async function creerDemande(donnees: DonneesDemande, creePar: string): Promise<ResultatDemande> {
  return obtenirBase().transaction(async (transaction) => {
    const [evenement] = await transaction
      .select({ code: evenements.code, estVisiblePlanning: evenements.estVisiblePlanning })
      .from(evenements)
      .where(eq(evenements.id, donnees.evenementId));
    if (!evenement?.estVisiblePlanning) return { ok: false, erreur: "evenement" };
    const [employe] = await transaction.select({ prenom: employes.prenom, nom: employes.nom }).from(employes).where(eq(employes.id, donnees.employeId)).for("update");
    if (!employe) return { ok: false, erreur: "employe" };

    const touche = (debut: AnyPgColumn, fin: AnyPgColumn) => and(lte(debut, donnees.fin), gte(fin, donnees.debut));
    const [[demande], [saisie]] = await Promise.all([
      transaction
        .select({ id: demandesConges.id })
        .from(demandesConges)
        .where(and(eq(demandesConges.employeId, donnees.employeId), eq(demandesConges.evenementId, donnees.evenementId), ne(demandesConges.statut, "refusee"), touche(demandesConges.dateDebut, demandesConges.dateFin)))
        .limit(1),
      transaction
        .select({ id: evenementsEmployes.id })
        .from(evenementsEmployes)
        .where(and(eq(evenementsEmployes.employeId, donnees.employeId), eq(evenementsEmployes.evenementId, donnees.evenementId), touche(evenementsEmployes.dateDebut, evenementsEmployes.dateFin)))
        .limit(1),
    ]);
    if (demande || saisie) return { ok: false, erreur: "chevauchement" };
    const saisieDemandee = { debut: donnees.debut, fin: donnees.fin, debutMinutes: null, finMinutes: null };
    const insuffisant = await employesAuSoldeInsuffisant([donnees.employeId], donnees.evenementId, saisieDemandee, jourDansFuseau(new Date(), FUSEAU_HORAIRE));
    if (insuffisant.length > 0) return { ok: false, erreur: "solde_insuffisant" };

    await transaction.insert(demandesConges).values({
      id: crypto.randomUUID(),
      employeId: donnees.employeId,
      evenementId: donnees.evenementId,
      dateDebut: donnees.debut,
      dateFin: donnees.fin,
      remarque: donnees.remarque,
      creePar,
    });
    return { ok: true, employeNom: `${employe.prenom} ${employe.nom}`, code: evenement.code };
  });
}

/** Annule (supprime) une demande encore en attente. Faux si elle n'existe plus ou est déjà traitée. */
export async function annulerDemande(id: string): Promise<{ ok: true } | { ok: false; erreur: "introuvable" | "non_annulable" }> {
  const supprimees = await obtenirBase()
    .delete(demandesConges)
    .where(and(eq(demandesConges.id, id), eq(demandesConges.statut, "en_attente")))
    .returning({ id: demandesConges.id });
  if (supprimees.length > 0) return { ok: true };
  const [existe] = await obtenirBase().select({ id: demandesConges.id }).from(demandesConges).where(eq(demandesConges.id, id));
  return { ok: false, erreur: existe ? "non_annulable" : "introuvable" };
}

type Validateur = Droits & { id: string; nom: string };

export type ResultatDecision =
  | { ok: true; niveau: NiveauValidation; statut: string; employeNom: string; code: string; debut: string; fin: string }
  | { ok: false; erreur: "introuvable" | "deja_traitee" | "niveau_interdit" | "chevauchement" | "solde_insuffisant" | "evenement" };

/**
 * Décision d'un validateur au niveau que la demande attend, dans une transaction qui verrouille
 * la demande. Accordée au niveau 3, la demande devient une saisie d'événement (mêmes contrôles que
 * Saisie des événements : chevauchement, solde bloquant) ; si cette saisie est refusée, rien n'est écrit.
 */
export async function deciderDemande({ id, decision, motif }: DonneesDecision, validateur: Validateur): Promise<ResultatDecision> {
  return obtenirBase().transaction(async (transaction) => {
    const [demande] = await transaction
      .select({ employeId: demandesConges.employeId, evenementId: demandesConges.evenementId, debut: demandesConges.dateDebut, fin: demandesConges.dateFin, remarque: demandesConges.remarque, statut: demandesConges.statut, niveau: demandesConges.niveau, code: evenements.code, prenom: employes.prenom, nom: employes.nom })
      .from(demandesConges)
      .innerJoin(evenements, eq(evenements.id, demandesConges.evenementId))
      .innerJoin(employes, eq(employes.id, demandesConges.employeId))
      .where(eq(demandesConges.id, id))
      .for("update", { of: demandesConges });
    if (!demande) return { ok: false, erreur: "introuvable" };
    const statutActuel = demande.statut === "validee" || demande.statut === "refusee" ? demande.statut : "en_attente";
    const suite = suiteDeLaDecision({ statut: statutActuel, niveau: demande.niveau }, decision, validateur);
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
    const niveauDecide = demande.niveau as NiveauValidation;
    await transaction.insert(validationsDemandes).values({ id: crypto.randomUUID(), demandeId: id, niveau: niveauDecide, decision, motif: decision === "refusee" ? motif : null, validePar: validateur.id, valideParNom: validateur.nom });
    await transaction.update(demandesConges).set({ statut: suite.statut, niveau: suite.niveau, absenceId }).where(eq(demandesConges.id, id));
    return { ok: true, niveau: niveauDecide, statut: suite.statut, employeNom: `${demande.prenom} ${demande.nom}`, code: demande.code, debut: demande.debut, fin: demande.fin };
  });
}

