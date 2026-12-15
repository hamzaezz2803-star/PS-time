import "server-only";

import { and, asc, eq, gte, inArray, lt, type SQL } from "drizzle-orm";
import { FUSEAU_HORAIRE, STATISTIQUES_EMPLOYES_MAX, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { ajouterJours, joursEntre } from "@/lib/metier/compteurs/periodes";
import { jourEtMinuteLocaux } from "@/lib/metier/dates";
import { journeeDeService } from "@/lib/metier/journee-service";
import { jourDeService, planningDuJour } from "@/lib/metier/planning-jour";
import type { EmployeStatistiques, EvenementEnJournees, Maintenant } from "@/lib/metier/statistiques-presence";
import { evenementsEnJourneesDeLaPeriode, joursPartielsParEmploye } from "./absences";
import { obtenirBase } from "./base";
import { chargerHoraireDynamique } from "./horaire-dynamique";
import { chargerPlanning } from "./planning";
import { departements, employes, pointages } from "./schema";

export type DonneesStatistiques = { employes: EmployeEquipe[]; jours: string[]; maintenant: Maintenant; estTronque: boolean };

/** Employé de l'équipe, avec ce qu'il faut pour l'afficher dans un état (matricule, nom). */
export type EmployeEquipe = EmployeStatistiques & { matricule: string; nomComplet: string };

/**
 * Pointages de la période (un jour de marge de chaque côté pour le fuseau), en heure de Casablanca :
 * ceux des employés donnés, ou de tous si `employeIds` est absent.
 */
async function pointagesDeLaPeriode(debut: string, fin: string, employeIds?: string[]) {
  const lignes = await obtenirBase()
    .select({ employeId: pointages.employeId, horodatage: pointages.horodatage, etat: pointages.etat })
    .from(pointages)
    .where(
      and(
        employeIds ? inArray(pointages.employeId, employeIds) : undefined,
        gte(pointages.horodatage, new Date(Date.parse(`${debut}T00:00:00Z`) - UN_JOUR_MILLISECONDES)),
        lt(pointages.horodatage, new Date(Date.parse(`${fin}T00:00:00Z`) + 2 * UN_JOUR_MILLISECONDES)),
      ),
    )
    // Par employé puis par heure : même ordre pour chacun, et PostgreSQL lit l'index (employé, horodatage) sans trier.
    .orderBy(asc(pointages.employeId), asc(pointages.horodatage));
  return lignes.map((ligne) => ({ ...ligne, ...jourEtMinuteLocaux(ligne.horodatage, FUSEAU_HORAIRE) }));
}

/** Regroupe des éléments par employé. */
function parEmploye<T extends { employeId: string }>(elements: readonly T[]): Map<string, T[]> {
  const groupes = new Map<string, T[]>();
  for (const element of elements) {
    const siens = groupes.get(element.employeId);
    if (siens) siens.push(element);
    else groupes.set(element.employeId, [element]);
  }
  return groupes;
}

/**
 * Journées de service de l'équipe (STATISTIQUES_EMPLOYES_MAX employés au plus, ceux qui
 * répondent à `filtre`) du `debut` au `fin` : horaire prévu (horaire dynamique, sinon rotation),
 * pointages, événements en journées entières et jours touchés par un événement partiel. Les employés
 * d'abord, puis le reste en parallèle. Sert aux statistiques du
 * tableau de bord et aux états.
 */
export async function chargerJourneesEquipe(debut: string, fin: string, filtre?: SQL): Promise<{ employes: EmployeEquipe[]; estTronque: boolean }> {
  const jours = joursEntre(debut, fin);
  const lignesEmployes = await obtenirBase()
    .select({
      id: employes.id,
      matricule: employes.matricule,
      prenom: employes.prenom,
      nom: employes.nom,
      groupeId: employes.groupeId,
      departement: departements.nom,
      dateEmbauche: employes.dateEmbauche,
      dateDebutEmploi: employes.dateDebutEmploi,
      dateFinEmploi: employes.dateFinEmploi,
    })
    .from(employes)
    .innerJoin(departements, eq(departements.id, employes.departementId))
    .where(filtre)
    .orderBy(asc(employes.nom), asc(employes.prenom), asc(employes.id))
    .limit(STATISTIQUES_EMPLOYES_MAX + 1);
  const estTronque = lignesEmployes.length > STATISTIQUES_EMPLOYES_MAX;
  const equipe = lignesEmployes.slice(0, STATISTIQUES_EMPLOYES_MAX);
  // Avec un filtre (état d'un département ou d'un employé, planning d'un groupe), seuls les pointages
  // de ces employés sont lus : un état d'un employé sur 93 jours ne relit plus ceux de toute l'entreprise.
  const [locaux, evenementsPeriode, joursPartiels] = await Promise.all([
    pointagesDeLaPeriode(debut, fin, filtre ? equipe.map((employe) => employe.id) : undefined),
    evenementsEnJourneesDeLaPeriode(debut, fin),
    joursPartielsParEmploye(debut, fin),
  ]);
  const [planning, horaireDynamique] = await Promise.all([
    chargerPlanning(equipe),
    chargerHoraireDynamique(locaux.map(({ employeId, horodatage }) => ({ employeId, horodatage }))),
  ]);
  const donnees = { ...planning, horaireDynamique };
  const pointagesParEmploye = parEmploye(locaux);
  const evenementsParEmploye = parEmploye(evenementsPeriode);

  return {
    estTronque,
    employes: equipe.map((employe) => {
      // Un pointage après minuit peut appartenir au service de nuit de la veille.
      const siens = (pointagesParEmploye.get(employe.id) ?? []).map((pointage) => ({ ...pointage, ...jourDeService(employe, pointage, donnees) }));
      const evenements: EvenementEnJournees[] = (evenementsParEmploye.get(employe.id) ?? []).map(({ id, debut: du, fin: au, code, nom, type, priorite, neutralisePointage, effet, estJustification }) => ({
        id,
        effet,
        estJustification,
        debut: du,
        fin: au,
        code,
        nom,
        type,
        priorite,
        neutralisePointage,
      }));
      return {
        id: employe.id,
        matricule: employe.matricule,
        nomComplet: `${employe.prenom} ${employe.nom}`,
        departement: employe.departement,
        debutEmploi: employe.dateDebutEmploi ?? employe.dateEmbauche,
        finEmploi: employe.dateFinEmploi,
        evenements,
        joursPartiels: joursPartiels.get(employe.id),
        jours: jours.map((jour) => journeeDeService(jour, planningDuJour(employe, jour, donnees), siens)),
      };
    }),
  };
}

/** Statistiques du tableau de bord : toute l'équipe sur les `nombreJours` derniers jours (aujourd'hui compris). */
export async function chargerStatistiques(nombreJours: number, maintenantInstant: Date): Promise<DonneesStatistiques> {
  const maintenant = jourEtMinuteLocaux(maintenantInstant, FUSEAU_HORAIRE);
  const debut = ajouterJours(maintenant.jour, -(nombreJours - 1));
  const { employes: equipe, estTronque } = await chargerJourneesEquipe(debut, maintenant.jour);
  return { maintenant: { jour: maintenant.jour, minute: maintenant.minutes }, jours: joursEntre(debut, maintenant.jour), estTronque, employes: equipe };
}
