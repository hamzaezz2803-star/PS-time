/**
 * Résumé d'une journée pour le Détail jour (historique et détail d'un compteur de la semaine ou
 * du mois) : horaire, entrée, sortie, temps travaillé, retard et événement retenu. Fonction pure,
 * testée dans resume-jour.test.ts ; mêmes règles que les compteurs et les statistiques.
 */
import type { EffetEvenement } from "../constantes.ts";
import { appliquerJustification, entreeSortie, estJourDeRepos, variablesDuJour, type JourService, type ValeursVariables } from "./compteurs/variables.ts";
import { effetDe, evenementRetenu, type EvenementCandidat } from "./evenements.ts";

/**
 * Événement en journées entières de l'employé, avec ce qui le départage des autres. `saisieId` :
 * ligne d'evenements_employes (retrait d'un événement affecté depuis le Planning).
 */
export type EvenementPeriode = EvenementCandidat & { code: string; nom: string; type: "absence" | "presence"; debut: string; fin: string; saisieId?: string };

/** Événement d'une journée tel qu'affiché : effet sur le calcul et, s'il a été affecté depuis le Planning, sa saisie. */
export type EvenementResume = Pick<EvenementPeriode, "code" | "nom" | "type"> & { effet: EffetEvenement; justification: string | null };

/** Événement retenu, tel que l'utilisent les règles de la journée. */
type Retenu = Pick<EvenementPeriode, "type" | "estJustification" | "effet"> | null;

export type ResumeJour = {
  jour: string;
  /** Code du profil appliqué, ou null un jour de repos (ou sans planning). */
  profilCode: string | null;
  /** Aucune affectation ce jour-là : « Aucun horaire », à ne pas confondre avec un repos. */
  estSansPlanning: boolean;
  /** Nom du jour férié (repos), ou null. */
  ferie: string | null;
  entree: number | null;
  sortie: number | null;
  travailleMinutes: number | null;
  retardMinutes: number | null;
  /** Événement retenu ce jour-là (priorité, pointages), ou null. */
  evenement: EvenementResume | null;
  /** Événements du jour qui ne l'emportent pas (« non validés »). */
  nonValides: EvenementResume[];
};

const resumeEvenement = (evenement: EvenementPeriode): EvenementResume => ({
  code: evenement.code,
  nom: evenement.nom,
  type: evenement.type,
  effet: effetDe(evenement),
  justification: evenement.estJustification ? (evenement.saisieId ?? null) : null,
});

/**
 * Journée telle qu'elle compte une fois l'événement retenu connu : un profil non badgé présume
 * la présence aux heures prévues, sauf un jour d'absence retenue (congé, maladie...), où rien
 * n'est présumé (sinon l'employé serait à la fois absent et présent 4 h).
 */
export function journeeSelonEvenement(journee: JourService, retenu: Retenu): JourService {
  if (retenu?.type !== "absence" || !journee.horaire || journee.horaire.estBadge) return journee;
  return { ...journee, horaire: { ...journee.horaire, estBadge: true } };
}

/**
 * Variables d'une journée selon l'événement retenu : pas de présence présumée un jour d'absence
 * retenue, et pas de retard un jour d'événement de présence retenu (mission, formation : la
 * journée est justifiée ; décision du responsable du 27/11/2026). Un événement affecté depuis le
 * Planning applique en plus son effet (`appliquerJustification`).
 */
export function variablesSelonEvenement(journee: JourService, retenu: Retenu): ValeursVariables {
  const valeurs = appliquerJustification(variablesDuJour(journeeSelonEvenement(journee, retenu)), retenu);
  return retenu?.type === "presence" && !retenu.estJustification ? { ...valeurs, RETARD_MIN: null } : valeurs;
}

export function resumerJour(journee: JourService, evenements: readonly EvenementPeriode[]): ResumeJour {
  const duJour = evenements.filter((evenement) => evenement.debut <= journee.jour && journee.jour <= evenement.fin);
  const retenu = evenementRetenu(duJour, journee.pointages.length > 0, estJourDeRepos(journee));
  const valeurs = variablesSelonEvenement(journee, retenu);
  const { entree, sortie } = entreeSortie(journeeSelonEvenement(journee, retenu));
  return {
    jour: journee.jour,
    profilCode: journee.horaire ? (journee.profil?.code ?? null) : null,
    estSansPlanning: journee.estSansPlanning === true,
    ferie: journee.ferie ?? null,
    entree,
    sortie,
    travailleMinutes: valeurs.DUREE_TRAVAILLEE_MIN,
    retardMinutes: valeurs.RETARD_MIN,
    evenement: retenu ? resumeEvenement(retenu) : null,
    nonValides: duJour.filter((evenement) => evenement !== retenu).map(resumeEvenement),
  };
}
