import "server-only";

import { and, asc, count, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { circuitApplicable, type EtapeCircuit, type TypeSignataire } from "@/lib/metier/circuits";
import { premiereEtape, suivreEtapes, type EtapeSuivie } from "@/lib/metier/demandes-conges";
import type { DonneesDemande } from "@/lib/validation/demande-conge";
import type { DemandeConge, EtapeDemande } from "@/types";
import { obtenirBase } from "./base";
import { listerCircuits } from "./circuits";
import { employesAuSoldeInsuffisant } from "./droits-conges-soldes";
import { demandesConges, employes, etapesDemandes, evenements, evenementsEmployes, utilisateurs, validationsDemandes } from "./schema";
import { contexteDeLUnite, lireOrganisation, type Organisation } from "./signataires";

/** Sans aucun circuit (ce qui n'arrive pas : celui par défaut ne se supprime pas), le N+1, sinon un super administrateur. */
const CIRCUIT_DE_SECOURS: EtapeCircuit[] = [{ signataire: "n1", compteId: null, estObligatoire: true }];

const COLONNES_DEMANDE = {
  id: demandesConges.id,
  employeId: demandesConges.employeId,
  prenom: employes.prenom,
  nom: employes.nom,
  matricule: employes.matricule,
  departementId: employes.departementId,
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

type LigneDemande = Omit<DemandeConge, "statut" | "etapes"> & { statut: string; departementId: string };

/** Ajoute à chaque demande son suivi : décisions prises, étape en cours et étapes à venir, avec les noms. */
export async function completerDemandes(lignes: LigneDemande[], organisation: Organisation): Promise<DemandeConge[]> {
  if (lignes.length === 0) return [];
  const base = obtenirBase();
  const ids = lignes.map(({ id }) => id);
  const [etapes, decisions] = await Promise.all([
    base
      .select({ demandeId: etapesDemandes.demandeId, signataire: etapesDemandes.signataire, compteId: etapesDemandes.compteId, estObligatoire: etapesDemandes.estObligatoire })
      .from(etapesDemandes)
      .where(inArray(etapesDemandes.demandeId, ids))
      .orderBy(asc(etapesDemandes.ordre)),
    base
      .select({ demandeId: validationsDemandes.demandeId, niveau: validationsDemandes.niveau, decision: validationsDemandes.decision, motif: validationsDemandes.motif, nom: validationsDemandes.valideParNom, pour: validationsDemandes.pourNom })
      .from(validationsDemandes)
      .where(inArray(validationsDemandes.demandeId, ids)),
  ]);
  return lignes.map(({ departementId, ...ligne }) => {
    const statut = ligne.statut === "validee" || ligne.statut === "refusee" ? ligne.statut : "en_attente";
    const suivi = suivreEtapes(
      { statut, niveau: ligne.niveau },
      etapes.filter(({ demandeId }) => demandeId === ligne.id).map(({ signataire, compteId, estObligatoire }) => ({ signataire: signataire as TypeSignataire, compteId, estObligatoire })),
      decisions.filter(({ demandeId }) => demandeId === ligne.id).map(({ niveau, decision, motif, nom, pour }) => ({ niveau, motif, nom, pour, estAccord: decision === "validee" })),
      contexteDeLUnite(organisation, departementId),
    );
    return { ...ligne, statut, etapes: suivi.map((etape) => enClair(etape, organisation)) };
  });
}

/** Étape du suivi avec le nom du signataire (null : un super administrateur). */
function enClair(etape: EtapeSuivie, { noms }: Organisation): EtapeDemande {
  const { ordre, signataire, etat } = etape;
  if ("decision" in etape) {
    const { nom, pour, motif } = etape.decision;
    return { ordre, signataire, etat, nom, compteId: null, pour, motif };
  }
  const compteId = "compteId" in etape ? etape.compteId : null;
  return { ordre, signataire, etat, nom: compteId && (noms.get(compteId) ?? null), compteId, pour: null, motif: null };
}

export const requeteDemandes = () =>
  obtenirBase()
    .select(COLONNES_DEMANDE)
    .from(demandesConges)
    .innerJoin(employes, eq(employes.id, demandesConges.employeId))
    .innerJoin(evenements, eq(evenements.id, demandesConges.evenementId))
    .leftJoin(utilisateurs, eq(utilisateurs.id, demandesConges.creePar));

const deLEmploye = (employeId?: string) => (employeId ? eq(demandesConges.employeId, employeId) : undefined);

/** Une page des demandes (toutes, ou celles d'un employé), de la plus récente à la plus ancienne. */
export async function listerDemandes(page: number, parPage: number, employeId?: string): Promise<DemandeConge[]> {
  const [lignes, organisation] = await Promise.all([
    requeteDemandes()
      .where(deLEmploye(employeId))
      .orderBy(desc(demandesConges.creeLe))
      .limit(parPage)
      .offset((page - 1) * parPage),
    lireOrganisation(),
  ]);
  return completerDemandes(lignes, organisation);
}

export async function compterDemandes(employeId?: string): Promise<number> {
  const [resultat] = await obtenirBase().select({ total: count() }).from(demandesConges).where(deLEmploye(employeId));
  return resultat?.total ?? 0;
}

export type ResultatDemande = { ok: true; id: string; employeNom: string; code: string } | { ok: false; erreur: "employe" | "evenement" | "chevauchement" | "solde_insuffisant" };

/**
 * Enregistre une demande, avec les étapes du circuit de l'unité de l'employé. Refusée si une demande en cours ou validée, ou une
 * saisie du même événement touche déjà ces jours, ou si le droit aux congés bloquant serait dépassé.
 * `parEmploye` : l'employé demande pour lui-même, donc seulement un événement d'absence.
 * Transaction qui verrouille l'employé : deux demandes simultanées ne se chevauchent pas.
 */
export async function creerDemande(donnees: DonneesDemande, creePar: string, parEmploye = false): Promise<ResultatDemande> {
  const [organisation, circuits] = await Promise.all([lireOrganisation(), listerCircuits()]);
  return obtenirBase().transaction(async (transaction) => {
    const [evenement] = await transaction
      .select({ code: evenements.code, type: evenements.type, estVisiblePlanning: evenements.estVisiblePlanning })
      .from(evenements)
      .where(eq(evenements.id, donnees.evenementId));
    if (!evenement?.estVisiblePlanning || (parEmploye && evenement.type !== "absence")) return { ok: false, erreur: "evenement" };
    const [employe] = await transaction.select({ prenom: employes.prenom, nom: employes.nom, departementId: employes.departementId }).from(employes).where(eq(employes.id, donnees.employeId)).for("update");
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

    const demandeId = crypto.randomUUID();
    const etapes = circuitApplicable(circuits, organisation.unites, employe.departementId, donnees.evenementId)?.etapes ?? CIRCUIT_DE_SECOURS;
    await transaction.insert(demandesConges).values({
      id: demandeId,
      employeId: donnees.employeId,
      evenementId: donnees.evenementId,
      dateDebut: donnees.debut,
      dateFin: donnees.fin,
      remarque: donnees.remarque,
      niveau: premiereEtape(etapes, contexteDeLUnite(organisation, employe.departementId)),
      creePar,
    });
    await transaction.insert(etapesDemandes).values(etapes.map((etape, rang) => ({ ...etape, demandeId, ordre: rang + 1 })));
    return { ok: true, id: demandeId, employeNom: `${employe.prenom} ${employe.nom}`, code: evenement.code };
  });
}

/** Annule (supprime) une demande encore en attente. Avec `employeId` : seulement si elle est à cet employé (sinon introuvable). */
export async function annulerDemande(id: string, employeId?: string): Promise<{ ok: true } | { ok: false; erreur: "introuvable" | "non_annulable" }> {
  const supprimees = await obtenirBase()
    .delete(demandesConges)
    .where(and(eq(demandesConges.id, id), eq(demandesConges.statut, "en_attente"), deLEmploye(employeId)))
    .returning({ id: demandesConges.id });
  if (supprimees.length > 0) return { ok: true };
  const [existe] = await obtenirBase().select({ id: demandesConges.id }).from(demandesConges).where(and(eq(demandesConges.id, id), deLEmploye(employeId)));
  return { ok: false, erreur: existe ? "non_annulable" : "introuvable" };
}
