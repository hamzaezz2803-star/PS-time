/**
 * Variables des formules de compteurs, calculées pour une journée de service (la variation du
 * jour ; le cumul est calculé dans calcul.ts). La journée de service est le jour civil (heure de
 * Casablanca), prolongé le lendemain pour un service de nuit (pointages rattachés par `jourDeService`). Fonctions pures, testées dans variables.test.ts.
 * Libellés et règles affichés : lib/textes/variables-compteurs.ts.
 */
import type { ProfilHoraire } from "../../../types/index.ts";
import { NUIT_DEBUT_MINUTES, NUIT_FIN_MINUTES } from "../../constantes.ts";
import { effetDe, type EvenementCandidat } from "../evenements.ts";
import { theoriqueMinutes, type Plage } from "../profil-horaire.ts";
import { reperesDuJour } from "./calendrier-jour.ts";
import { dureeNette, passagesAlternes, presencesReelles, presencesValidees, type Passage, type Presence } from "./temps.ts";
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
  { nom: "DUREE_VALIDEE_MIN", unite: "minutes" },
  { nom: "DUREE_TOTALE_MIN", unite: "minutes" },
  { nom: "DEBIT_CREDIT_MIN", unite: "minutes" },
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
  { nom: "DEBUT_PREVU_MIN", unite: "minutes" },
  { nom: "FIN_PREVUE_MIN", unite: "minutes" },
  { nom: "ARRIVEE_MIN", unite: "minutes" },
  { nom: "DEPART_MIN", unite: "minutes" },
  { nom: "DUREE_PAUSE_MIN", unite: "minutes" },
  { nom: "JOUR_SEMAINE", unite: "nombre" },
  { nom: "JOUR_MOIS", unite: "nombre" },
  { nom: "MOIS", unite: "nombre" },
  { nom: "NUMERO_SEMAINE", unite: "nombre" },
  { nom: "ANCIENNETE_MOIS", unite: "nombre" },
  { nom: "ANCIENNETE_ANNEES", unite: "nombre" },
  { nom: "JOUR_REPOS", unite: "nombre" },
  { nom: "JOUR_FERIE", unite: "nombre" },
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
export type HorairePrevu = {
  debutPrevu: number;
  finPrevue: number;
  dureePrevue: number;
  estBadge: boolean;
  /** Plages et pause minimum du profil ; absentes : pas de pause d'office, validé entre début et fin prévus. */
  plages?: Plage[];
  repasMinimum?: number | null;
};

/** Journée de service : horaire prévu (null = repos ou aucun planning) et pointages (minutes locales). */
export type JourService = {
  jour: string;
  horaire: HorairePrevu | null;
  pointages: number[];
  /** Les mêmes pointages avec leur état ; absent : arrivées et départs en alternance. */
  passages?: Passage[];
  /** Journée pas encore finie, ou hors de la période d'emploi : rien ne peut y être mis au débit. */
  estHorsDecompte?: boolean;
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
    plages: profil.plages,
    repasMinimum: profil.repasMinimumMinutes,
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
 * Journée telle qu'elle compte une fois l'événement retenu connu : un profil non badgé présume
 * la présence aux heures prévues, sauf un jour d'absence retenue (congé, maladie...), où rien
 * n'est présumé (sinon l'employé serait à la fois absent et présent 4 h).
 */
export function journeeSelonEvenement(journee: JourService, retenu: { type: "absence" | "presence" } | null): JourService {
  if (retenu?.type !== "absence" || !journee.horaire || journee.horaire.estBadge) return journee;
  return { ...journee, horaire: { ...journee.horaire, estBadge: true } };
}

/** Présences de la journée, ou null si elles sont inconnues (aucun pointage, ou un pointage manque). */
export function presencesDuJour({ pointages, passages }: Pick<JourService, "pointages" | "passages">): Presence[] | null {
  return pointages.length === 0 ? null : presencesReelles(passages ?? passagesAlternes(pointages));
}

/** Plages du profil ; à défaut, une plage fixe du début à la fin prévus. */
export const plagesPrevues = ({ plages = [], debutPrevu, finPrevue }: HorairePrevu): Plage[] => (plages.length > 0 ? plages : [{ debut: debutPrevu, fin: finPrevue, type: "fixe" }]);

/** Pauses pointées : les trous entre les présences. */
const pausePointee = (presences: Presence[] | null) => presences && presences.slice(1).reduce((total, { debut }, rang) => total + debut - presences[rang].fin, 0);

/** Temps badgé et temps validé de la journée, pauses retirées (temps.ts). Un jour sans horaire, tout le temps badgé est validé. */
function tempsDuJour(jour: JourService): { badge: number | null; valide: number | null } {
  const { horaire } = jour;
  if (horaire && !horaire.estBadge) return { badge: horaire.dureePrevue, valide: horaire.dureePrevue };
  const reelles = presencesDuJour(jour);
  if (!reelles) return { badge: null, valide: null };
  const { plages = [], repasMinimum = null } = horaire ?? {};
  const badge = dureeNette(reelles, plages, repasMinimum);
  if (!horaire) return { badge, valide: badge };
  const passages = jour.passages ?? passagesAlternes(jour.pointages);
  return { badge, valide: dureeNette(presencesValidees(passages, plagesPrevues(horaire)), plages, repasMinimum) };
}

/**
 * Journée justifiée par un événement affecté depuis le Planning (réunion du 02/12/2026) : ni
 * retard ni départ anticipé. Avec un effet de présence (mission, formation), d'où qu'il ait été
 * saisi (Planning, Détail jour, Saisie des événements), le
 * théorique compte comme réalisé (présent, sans dépassement) ; avec un effet d'absence,
 * l'employé n'est pas compté présent. Les pointages restent en base, rien n'est effacé.
 * Une absence retenue malgré des pointages (priorité, pointage neutralisé, affectation depuis le
 * Planning) compte le temps pointé en heures supplémentaires (`heuresSupPendantAbsence`).
 */
export function appliquerJustification(valeurs: ValeursVariables, retenu: (Pick<EvenementCandidat, "estJustification" | "effet"> & { type: "absence" | "presence" }) | null): ValeursVariables {
  if (!retenu) return valeurs;
  if (retenu.type === "absence") {
    const avecSup = heuresSupPendantAbsence(valeurs);
    return retenu.estJustification ? { ...avecSup, RETARD_MIN: 0, DEPART_ANTICIPE_MIN: 0, PRESENT: 0 } : avecSup;
  }
  const sansEcart = { ...valeurs, RETARD_MIN: 0, DEPART_ANTICIPE_MIN: 0 };
  if (effetDe(retenu) === "presence" || effetDe(retenu) === "presence_distance") {
    return { ...sansEcart, DUREE_TRAVAILLEE_MIN: valeurs.DUREE_PREVUE_MIN, DUREE_VALIDEE_MIN: valeurs.DUREE_PREVUE_MIN, PRESENT: 1, AVANCE_MIN: 0, DEPASSEMENT_MIN: 0 };
  }
  return sansEcart;
}

/**
 * Employé venu pointer un jour d'absence retenue (ex. Karim en congé qui vient travailler ;
 * demande du responsable du 16/12/2026) : l'absence reste comptée et tout le temps pointé devient
 * des heures supplémentaires, sans retard, avance ni départ anticipé. Rien sans pointage ; inconnu
 * (null) si un pointage manque.
 */
function heuresSupPendantAbsence(valeurs: ValeursVariables): ValeursVariables {
  if ((valeurs.NB_POINTAGES ?? 0) === 0) return valeurs;
  return { ...valeurs, DEPASSEMENT_MIN: valeurs.DUREE_TRAVAILLEE_MIN, RETARD_MIN: 0, AVANCE_MIN: 0, DEPART_ANTICIPE_MIN: 0 };
}

/**
 * Variables d'une journée. Une valeur inconnue vaut null, jamais 0. `codes` : codes d'événements
 * qui donnent JOURS_<code> et MIN_<code>.
 */
export function variablesDuJour(journee: JourService, codes: CodesCompteurs = AUCUN_CODE): ValeursVariables {
  const { retenu, enHeures } = evenementsDeLaJournee({ jour: journee.jour, dureePrevue: null, aPointe: journee.pointages.length > 0, estRepos: estJourDeRepos(journee), evenements: journee.evenements ?? [] });
  const jour = journeeSelonEvenement(journee, retenu);
  const { horaire } = jour;
  const temps = tempsDuJour(jour);
  const presences = presencesDuJour(jour);
  const { entree, sortie } = entreeSortie(jour);
  const ecart = (calcul: (h: HorairePrevu, minute: number) => number, minute: number | null) =>
    horaire && minute !== null ? partiePositive(calcul(horaire, minute)) : null;
  const valeurs: ValeursVariables = {
    DUREE_PREVUE_MIN: horaire ? horaire.dureePrevue : null,
    DUREE_TRAVAILLEE_MIN: temps.badge,
    DUREE_VALIDEE_MIN: temps.valide,
    RETARD_MIN: ecart((h, minute) => minute - h.debutPrevu, entree),
    AVANCE_MIN: ecart((h, minute) => h.debutPrevu - minute, entree),
    DEPART_ANTICIPE_MIN: ecart((h, minute) => h.finPrevue - minute, sortie),
    DEPASSEMENT_MIN: ecart((h, minute) => minute - h.finPrevue, sortie),
    NB_POINTAGES: jour.pointages.length,
    DEBUT_PREVU_MIN: horaire ? horaire.debutPrevu : null,
    FIN_PREVUE_MIN: horaire ? horaire.finPrevue : null,
    ARRIVEE_MIN: entree,
    DEPART_MIN: sortie,
    DUREE_PAUSE_MIN: pausePointee(presences),
    ...reperesDuJour(jour.jour),
    JOUR_REPOS: estJourDeRepos(jour) ? 1 : 0,
    JOUR_FERIE: jour.ferie ? 1 : 0,
    A_HORAIRE: horaire ? 1 : 0,
    PRESENT: entree !== null ? 1 : 0,
    DUREE_NUIT_MIN: horaire && !horaire.estBadge ? minutesDeNuit(entree, sortie, NUIT_FIN_MINUTES, NUIT_DEBUT_MINUTES) : minutesDeNuitPresences(presences),
    ...variablesEvenementsDuJour(
      { jour: jour.jour, dureePrevue: horaire ? horaire.dureePrevue : null, aPointe: jour.pointages.length > 0, estRepos: estJourDeRepos(jour), evenements: jour.evenements },
      codes,
    ),
  };
  const completes = appliquerJustification(valeurs, retenu);
  // Présence validée et événements de présence en heures ou en demi-journée (la journée entière est déjà dans le validé).
  const minutesPresence = minutesSaisies(enHeures.filter((evenement) => evenement.type === "presence"));
  const valide = completes.DUREE_VALIDEE_MIN;
  completes.DUREE_TOTALE_MIN = valide === null && minutesPresence === 0 ? null : (valide ?? 0) + minutesPresence;
  completes.DEBIT_CREDIT_MIN = debitCreditDuJour(jour, completes, retenu, enHeures);
  return avecComptesDuJour(completes);
}

const minutesDeNuitPresences = (presences: Presence[] | null) =>
  presences && presences.reduce((total, { debut, fin }) => total + (minutesDeNuit(debut, fin, NUIT_FIN_MINUTES, NUIT_DEBUT_MINUTES) ?? 0), 0);

const minutesSaisies = (evenements: readonly EvenementCompteur[]) => evenements.reduce((total, { debutMinutes, finMinutes }) => total + (finMinutes ?? 0) - (debutMinutes ?? 0), 0);

/**
 * Débit / crédit de la journée, une seule règle par type de journée (13/12/2026, validée par le
 * responsable) : travaillée = validé − prévu ; événement de présence ou absence justifiée = 0 ;
 * absence non payée ou non justifiée = − prévu ; repos ou férié travaillé = temps travaillé. Un
 * événement en heures ou en demi-journée comble le manque, sans jamais créer de crédit. Inconnu
 * s'il manque un pointage ou si la journée n'est pas finie.
 */
function debitCreditDuJour(jour: JourService, valeurs: ValeursVariables, retenu: EvenementCompteur | null, enHeures: readonly EvenementCompteur[]): number | null {
  const { horaire } = jour;
  const estIncomplet = jour.pointages.length > 0 && valeurs.DUREE_VALIDEE_MIN === null;
  if (!horaire) return jour.pointages.length === 0 ? 0 : valeurs.DUREE_TRAVAILLEE_MIN;
  if (jour.estHorsDecompte) return null;
  if (retenu) return effetDe(retenu) === "absence_non_payee" ? -horaire.dureePrevue : 0;
  if (estIncomplet) return null;
  const ecart = (valeurs.DUREE_VALIDEE_MIN ?? 0) - horaire.dureePrevue;
  const justifie = minutesSaisies(enHeures.filter((evenement) => effetDe(evenement) !== "absence_non_payee"));
  return ecart >= 0 ? ecart : Math.min(0, ecart + justifie);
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
