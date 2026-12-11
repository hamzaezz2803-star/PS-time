/**
 * Variables des formules de compteurs, calculées pour une journée de service (la variation du
 * jour ; le cumul est calculé dans calcul.ts). La journée de service est le jour civil (heure de
 * Casablanca), prolongé le lendemain pour un service de nuit (pointages rattachés par `jourDeService`). Fonctions pures, testées dans variables.test.ts.
 * Libellés et règles affichés : lib/textes/variables-compteurs.ts.
 */
import type { ProfilHoraire } from "../../../types/index.ts";
import { NUIT_DEBUT_MINUTES, NUIT_FIN_MINUTES } from "../../constantes.ts";
import { effetDe, type EvenementCandidat } from "../evenements.ts";
import { theoriqueMinutes } from "../profil-horaire.ts";
import {
  AUCUN_CODE,
  evenementsDeLaJournee,
  minutesDeNuit,
  variablesDroitsDesCodes,
  variablesEvenementsDuJour,
  variablesJourDesCodes,
  type CodesCompteurs,
  type EvenementCompteur,
} from "./variables-evenements.ts";

export type UniteVariable = "minutes" | "nombre" | "jours";
type DefinitionVariable = { nom: string; unite: UniteVariable };

/**
 * Registre des variables d'une journée (la formule d'un compteur donne sa variation du jour ;
 * le cumul l'additionne). Les NB_ valent 1 ou 0 pour le jour. TRAVAILLE_SEMAINE_AVANT_MIN
 * (travaillé du lundi à la veille) sert aux seuils de la semaine (calcul.ts).
 */
export const VARIABLES_COMPTEURS = [
  { nom: "DUREE_PREVUE_MIN", unite: "minutes" },
  { nom: "DUREE_TRAVAILLEE_MIN", unite: "minutes" },
  { nom: "TRAVAILLE_SEMAINE_AVANT_MIN", unite: "minutes" },
  { nom: "DEBIT_CREDIT_VEILLE_MIN", unite: "minutes" },
  { nom: "RETARD_MIN", unite: "minutes" },
  { nom: "AVANCE_MIN", unite: "minutes" },
  { nom: "DEPART_ANTICIPE_MIN", unite: "minutes" },
  { nom: "DEPASSEMENT_MIN", unite: "minutes" },
  { nom: "NB_POINTAGES", unite: "nombre" },
  { nom: "DUREE_NUIT_MIN", unite: "minutes" },
  { nom: "DUREE_ABSENCE_MIN", unite: "minutes" },
  { nom: "DUREE_EVT_PRESENCE_MIN", unite: "minutes" },
  { nom: "JOURS_ABSENCE", unite: "jours" },
  { nom: "JOURS_NON_PAYES", unite: "jours" },
  { nom: "A_HORAIRE", unite: "nombre" },
  { nom: "PRESENT", unite: "nombre" },
  { nom: "NB_JOURS", unite: "jours" },
  { nom: "NB_JOURS_PLANIFIES", unite: "jours" },
  { nom: "NB_JOURS_TRAVAILLES", unite: "jours" },
  { nom: "NB_ABSENCES", unite: "jours" },
  { nom: "NB_JOURS_INCOMPLETS", unite: "jours" },
] as const satisfies readonly DefinitionVariable[];

/** Noms des variables utilisables dans une formule, événements de l'installation compris. */
export function variablesPour(codes: CodesCompteurs = AUCUN_CODE): string[] {
  return [...VARIABLES_COMPTEURS.map((variable) => variable.nom), ...variablesJourDesCodes(codes), ...variablesDroitsDesCodes(codes)];
}

export type ValeursVariables = Record<string, number | null>;

/** Horaire prévu d'une journée, en minutes depuis minuit. */
export type HorairePrevu = { debutPrevu: number; finPrevue: number; dureePrevue: number; estBadge: boolean };

/** Journée de service : horaire prévu (null = repos ou aucun planning) et pointages (minutes locales). */
export type JourService = {
  jour: string;
  horaire: HorairePrevu | null;
  pointages: number[];
  /** Profil appliqué, pour l'affichage (absent dans les calculs purs). */
  profil?: { code: string; nom: string; estDynamique: boolean } | null;
  /** Aucune affectation ne couvre ce jour (ni rotation, ni horaire dynamique) : ce n'est pas un repos. */
  estSansPlanning?: boolean;
  /** Nom du jour férié qui en fait un repos, pour l'affichage. */
  ferie?: string | null;
  /** Profil posé sur la journée depuis le Planning : identifiant de la ligne (repère et retrait). */
  profilJour?: string | null;
  /** Événements de l'employé qui touchent le jour ; absent = non chargés (variables d'événement inconnues). */
  evenements?: readonly EvenementCompteur[];
};

/** Jour de repos du planning (rotation ou profil Repos), à ne pas confondre avec un jour sans aucune affectation. */
export const estJourDeRepos = (journee: Pick<JourService, "horaire" | "estSansPlanning">): boolean => !journee.horaire && journee.estSansPlanning !== true;

/** Horaire prévu d'un profil de travail : de la première à la dernière plage fixe ; durée = somme des plages fixes. */
export function horaireDuProfil(profil: ProfilHoraire): HorairePrevu | null {
  const fixes = profil.plages.filter((plage) => plage.type === "fixe");
  if (fixes.length === 0) return null;
  return {
    debutPrevu: Math.min(...fixes.map((plage) => plage.debut)),
    finPrevue: Math.max(...fixes.map((plage) => plage.fin)),
    dureePrevue: theoriqueMinutes(profil.plages),
    estBadge: profil.estBadge,
  };
}

const partiePositive = (valeur: number) => Math.max(0, valeur);

/** Entrée et sortie retenues ; un profil non badgé est considéré présent aux heures prévues. */
export function entreeSortie({ horaire, pointages }: JourService): { entree: number | null; sortie: number | null } {
  if (horaire && !horaire.estBadge) return { entree: horaire.debutPrevu, sortie: horaire.finPrevue };
  const tries = [...pointages].sort((a, b) => a - b);
  const entree = tries[0] ?? null;
  const sortie = tries.length >= 2 ? tries[tries.length - 1] : null;
  return { entree, sortie: sortie !== null && sortie > (entree ?? sortie) ? sortie : null };
}

/**
 * Journée justifiée par un événement affecté depuis le Planning (réunion du 02/12/2026) : ni
 * retard ni départ anticipé ; avec un effet de présence (mission, présence à distance), le
 * théorique compte comme réalisé (présent, sans dépassement) ; avec un effet d'absence,
 * l'employé n'est pas compté présent. Les pointages restent en base, rien n'est effacé.
 */
export function appliquerJustification(valeurs: ValeursVariables, retenu: (Pick<EvenementCandidat, "estJustification" | "effet"> & { type: "absence" | "presence" }) | null): ValeursVariables {
  if (!retenu?.estJustification) return valeurs;
  const sansEcart = { ...valeurs, RETARD_MIN: 0, DEPART_ANTICIPE_MIN: 0 };
  if (effetDe(retenu) === "presence" || effetDe(retenu) === "presence_distance") {
    return { ...sansEcart, DUREE_TRAVAILLEE_MIN: valeurs.DUREE_PREVUE_MIN, PRESENT: 1, AVANCE_MIN: 0, DEPASSEMENT_MIN: 0 };
  }
  return { ...sansEcart, PRESENT: 0 };
}

/**
 * Variables d'une journée. Une valeur inconnue vaut null, jamais 0. `codes` : codes d'événements
 * qui donnent JOURS_<code> et MIN_<code>.
 */
export function variablesDuJour(jour: JourService, codes: CodesCompteurs = AUCUN_CODE): ValeursVariables {
  const { horaire } = jour;
  const { entree, sortie } = entreeSortie(jour);
  const ecart = (calcul: (h: HorairePrevu, minute: number) => number, minute: number | null) =>
    horaire && minute !== null ? partiePositive(calcul(horaire, minute)) : null;
  const valeurs: ValeursVariables = {
    DUREE_PREVUE_MIN: horaire ? horaire.dureePrevue : null,
    DUREE_TRAVAILLEE_MIN: entree !== null && sortie !== null ? sortie - entree : null,
    RETARD_MIN: ecart((h, minute) => minute - h.debutPrevu, entree),
    AVANCE_MIN: ecart((h, minute) => h.debutPrevu - minute, entree),
    DEPART_ANTICIPE_MIN: ecart((h, minute) => h.finPrevue - minute, sortie),
    DEPASSEMENT_MIN: ecart((h, minute) => minute - h.finPrevue, sortie),
    NB_POINTAGES: jour.pointages.length,
    A_HORAIRE: horaire ? 1 : 0,
    PRESENT: entree !== null ? 1 : 0,
    DUREE_NUIT_MIN: minutesDeNuit(entree, sortie, NUIT_FIN_MINUTES, NUIT_DEBUT_MINUTES),
    ...variablesEvenementsDuJour(
      { jour: jour.jour, dureePrevue: horaire ? horaire.dureePrevue : null, aPointe: jour.pointages.length > 0, estRepos: estJourDeRepos(jour), evenements: jour.evenements },
      codes,
    ),
  };
  const { retenu } = evenementsDeLaJournee({ jour: jour.jour, dureePrevue: null, aPointe: jour.pointages.length > 0, estRepos: estJourDeRepos(jour), evenements: jour.evenements ?? [] });
  return avecComptesDuJour(appliquerJustification(valeurs, retenu));
}

/** NB_ du jour (1 ou 0), après la justification par un événement : le cumul en fait des nombres de jours. */
function avecComptesDuJour(valeurs: ValeursVariables): ValeursVariables {
  const aHoraire = valeurs.A_HORAIRE === 1;
  const present = valeurs.PRESENT === 1;
  return {
    ...valeurs,
    NB_JOURS: 1,
    NB_JOURS_PLANIFIES: aHoraire ? 1 : 0,
    NB_JOURS_TRAVAILLES: present ? 1 : 0,
    NB_ABSENCES: aHoraire && !present ? 1 : 0,
    NB_JOURS_INCOMPLETS: present && valeurs.DUREE_TRAVAILLEE_MIN === null ? 1 : 0,
  };
}
