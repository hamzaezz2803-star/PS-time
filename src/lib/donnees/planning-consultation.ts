import "server-only";

import { and, eq, gte, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { PLANNING_EQUIPE_MAX, PLANNING_JOURS_MAX } from "@/lib/constantes";
import { joursEntre } from "@/lib/metier/compteurs/periodes";
import { codesColoresAffiches, couleursParDefaut, type CodeColore, type CouleursDefaut } from "@/lib/metier/couleurs-planning";
import { jourDePlanning, type JourPlanning, type PeriodeEmploi } from "@/lib/metier/planning-consultation";
import { evenementsEnJourneesDeLEmploye } from "./absences";
import { obtenirBase } from "./base";
import { aujourdhuiLocal, chargerJoursService } from "./compteurs-calcul";
import { lireCouleursPlanning } from "./couleurs-planning";
import { departements, employes, evenementsEmployes } from "./schema";
import { chargerJourneesEquipe } from "./statistiques-presence";

export type EmployePlanning = { id: string; nomComplet: string; matricule: string; departement: string };

/** `codesColores` : codes à couleur choisie affichés sur la période, repris dans la légende. */
export type ResultatPlanning = { ok: true; employe: EmployePlanning; jours: JourPlanning[]; codesColores: CodeColore[]; couleursDefaut: CouleursDefaut } | { ok: false; erreur: "employe" | "dates" };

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

/** Jours de la période touchés par un événement saisi en heures (un seul jour par saisie). */
async function joursAvecEvenementEnHeures(employeId: string, debut: string, fin: string): Promise<Set<string>> {
  const lignes = await obtenirBase()
    .select({ jour: evenementsEmployes.dateDebut })
    .from(evenementsEmployes)
    .where(and(eq(evenementsEmployes.employeId, employeId), isNotNull(evenementsEmployes.debutMinutes), gte(evenementsEmployes.dateDebut, debut), lte(evenementsEmployes.dateDebut, fin)));
  return new Set(lignes.map((ligne) => ligne.jour));
}

/** Les mêmes jours, par employé, pour une équipe. */
async function joursEnHeuresParEmploye(employeIds: readonly string[], debut: string, fin: string): Promise<Map<string, Set<string>>> {
  const parEmploye = new Map<string, Set<string>>();
  if (employeIds.length === 0) return parEmploye;
  const lignes = await obtenirBase()
    .select({ employeId: evenementsEmployes.employeId, jour: evenementsEmployes.dateDebut })
    .from(evenementsEmployes)
    .where(and(inArray(evenementsEmployes.employeId, [...employeIds]), isNotNull(evenementsEmployes.debutMinutes), gte(evenementsEmployes.dateDebut, debut), lte(evenementsEmployes.dateDebut, fin)));
  for (const { employeId, jour } of lignes) parEmploye.set(employeId, (parEmploye.get(employeId) ?? new Set()).add(jour));
  return parEmploye;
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
  const enHeures = await joursEnHeuresParEmploye(affiches.map(({ id }) => id), debut, fin);
  const aujourdhui = aujourdhuiLocal();
  const lignes = affiches.map(({ id, nomComplet, matricule, departement, debutEmploi, finEmploi, evenements, jours }) => ({
    employe: { id, nomComplet, matricule, departement },
    jours: jours.map((journee) => jourDePlanning(journee, (evenements ?? []).map((evenement) => ({ ...evenement, code: evenement.code ?? "", nom: evenement.nom ?? "", saisieId: evenement.id })), enHeures.get(id) ?? new Set(), aujourdhui, { debutEmploi, finEmploi }, couleurs)),
  }));
  return { lignes, estTronque: equipe.employes.length > affiches.length, codesColores: codesColoresAffiches(lignes.flatMap((ligne) => ligne.jours), couleurs), couleursDefaut: couleursParDefaut(couleurs) };
}

/**
 * Planning d'un employé de `debut` à `fin` (une année au plus) : chaque jour avec son horaire
 * prévu, l'événement retenu, ses pointages et ses anomalies. Calculé à l'affichage, jamais stocké.
 */
export async function chargerPlanningEmploye(employeId: string, debut: string, fin: string): Promise<ResultatPlanning> {
  if (joursEntre(debut, fin).length > PLANNING_JOURS_MAX) return { ok: false, erreur: "dates" };
  const employe = await lireEmploye(employeId);
  if (!employe) return { ok: false, erreur: "employe" };

  const [chargement, evenements, enHeures, couleurs] = await Promise.all([
    chargerJoursService(employeId, debut, fin, PLANNING_JOURS_MAX),
    evenementsEnJourneesDeLEmploye(employeId, debut, fin),
    joursAvecEvenementEnHeures(employeId, debut, fin),
    lireCouleursPlanning(),
  ]);
  if (!chargement.ok) return { ok: false, erreur: chargement.erreur };

  const aujourdhui = aujourdhuiLocal();
  const { debutEmploi, finEmploi, ...identite } = employe;
  const jours = chargement.jours.map((journee) => jourDePlanning(journee, evenements, enHeures, aujourdhui, { debutEmploi, finEmploi }, couleurs));
  return { ok: true, employe: identite, jours, codesColores: codesColoresAffiches(jours, couleurs), couleursDefaut: couleursParDefaut(couleurs) };
}
