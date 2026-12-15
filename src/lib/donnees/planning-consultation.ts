import "server-only";

import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { PLANNING_EQUIPE_MAX, PLANNING_JOURS_MAX } from "@/lib/constantes";
import { joursEntre } from "@/lib/metier/compteurs/periodes";
import { codesColoresAffiches, couleursParDefaut, type CodeColore, type CouleursDefaut, type CouleursPlanning } from "@/lib/metier/couleurs-planning";
import { jourDePlanning, type JourPlanning, type PeriodeEmploi } from "@/lib/metier/planning-consultation";
import { evenementsEnJourneesDeLEmploye, joursPartielsParEmploye } from "./absences";
import { obtenirBase } from "./base";
import { aujourdhuiLocal, chargerJoursService } from "./compteurs-calcul";
import { lireCouleursPlanning } from "./couleurs-planning";
import { departements, employes } from "./schema";
import { chargerJourneesEquipe } from "./statistiques-presence";

export type EmployePlanning = { id: string; nomComplet: string; matricule: string; departement: string };

/** `codesColores` : codes à couleur choisie affichés sur la période, repris dans la légende. */
export type ResultatPlanning = { ok: true; employe: EmployePlanning; jours: JourPlanning[]; codesColores: CodeColore[]; couleursDefaut: CouleursDefaut } | { ok: false; erreur: "employe" | "dates" };

/** Codes à couleur choisie réellement écrits dans les cases. */
const codesAffiches = (jours: readonly JourPlanning[], couleurs: CouleursPlanning) =>
  codesColoresAffiches(jours.map((jour) => ({ ...jour, evenement: jour.evenementAffiche })), couleurs);

async function lireEmploye(employeId: string): Promise<(EmployePlanning & PeriodeEmploi) | null> {
  const [ligne] = await obtenirBase()
    .select({
      id: employes.id,
      prenom: employes.prenom,
      nom: employes.nom,
      matricule: employes.matricule,
      departement: departements.nom,
      dateEmbauche: employes.dateEmbauche,
      dateDebutEmploi: employes.dateDebutEmploi,
      dateFinEmploi: employes.dateFinEmploi,
    })
    .from(employes)
    .innerJoin(departements, eq(departements.id, employes.departementId))
    .where(eq(employes.id, employeId))
    .limit(1);
  if (!ligne) return null;
  return {
    id: ligne.id,
    nomComplet: `${ligne.prenom} ${ligne.nom}`,
    matricule: ligne.matricule,
    departement: ligne.departement,
    debutEmploi: ligne.dateDebutEmploi ?? ligne.dateEmbauche,
    finEmploi: ligne.dateFinEmploi,
  };
}

export type CibleEquipe = { type: "departements"; ids: string[] } | { type: "groupe"; id: string };
export type LigneEquipe = { employe: EmployePlanning; jours: JourPlanning[] };

/** Planning des employés en poste d'un département ou d'un groupe (une semaine ou un mois). */
export async function chargerPlanningEquipe(cible: CibleEquipe, debut: string, fin: string): Promise<{ lignes: LigneEquipe[]; estTronque: boolean; codesColores: CodeColore[]; couleursDefaut: CouleursDefaut }> {
  const dansLaCible = cible.type === "groupe" ? eq(employes.groupeId, cible.id) : inArray(employes.departementId, cible.ids);
  const [equipe, couleurs] = await Promise.all([
    chargerJourneesEquipe(debut, fin, and(dansLaCible, or(isNull(employes.dateFinEmploi), gte(employes.dateFinEmploi, debut)))),
    lireCouleursPlanning(),
  ]);
  const affiches = equipe.employes.slice(0, PLANNING_EQUIPE_MAX);
  const aujourdhui = aujourdhuiLocal();
  const lignes = affiches.map(({ id, nomComplet, matricule, departement, debutEmploi, finEmploi, evenements, joursPartiels, jours }) => ({
    employe: { id, nomComplet, matricule, departement },
    jours: jours.map((journee) => jourDePlanning(journee, (evenements ?? []).map((evenement) => ({ ...evenement, code: evenement.code ?? "", nom: evenement.nom ?? "", saisieId: evenement.id })), joursPartiels ?? new Map(), aujourdhui, { debutEmploi, finEmploi }, couleurs)),
  }));
  return { lignes, estTronque: equipe.employes.length > affiches.length, codesColores: codesAffiches(lignes.flatMap((ligne) => ligne.jours), couleurs), couleursDefaut: couleursParDefaut(couleurs) };
}

/**
 * Planning d'un employé de `debut` à `fin` (une année au plus) : chaque jour avec son horaire
 * prévu, l'événement retenu, ses pointages et ses anomalies. Calculé à l'affichage, jamais stocké.
 */
export async function chargerPlanningEmploye(employeId: string, debut: string, fin: string): Promise<ResultatPlanning> {
  if (joursEntre(debut, fin).length > PLANNING_JOURS_MAX) return { ok: false, erreur: "dates" };
  const employe = await lireEmploye(employeId);
  if (!employe) return { ok: false, erreur: "employe" };

  const [chargement, evenements, partiels, couleurs] = await Promise.all([
    chargerJoursService(employeId, debut, fin, PLANNING_JOURS_MAX),
    evenementsEnJourneesDeLEmploye(employeId, debut, fin),
    joursPartielsParEmploye(debut, fin, employeId),
    lireCouleursPlanning(),
  ]);
  if (!chargement.ok) return { ok: false, erreur: chargement.erreur };

  const aujourdhui = aujourdhuiLocal();
  const { debutEmploi, finEmploi, ...identite } = employe;
  const jours = chargement.jours.map((journee) => jourDePlanning(journee, evenements, partiels.get(employeId) ?? new Map(), aujourdhui, { debutEmploi, finEmploi }, couleurs));
  return { ok: true, employe: identite, jours, codesColores: codesAffiches(jours, couleurs), couleursDefaut: couleursParDefaut(couleurs) };
}
