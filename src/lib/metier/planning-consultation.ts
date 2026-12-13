/**
 * Consultation > Planning (sur le modèle de Gestor) : une journée du planning d'un employé, ses
 * anomalies, la grille d'un mois (semaines du lundi au dimanche) et les totaux. Fonctions pures,
 * testées dans planning-consultation.test.ts ; mêmes règles que les compteurs et le Détail jour.
 */
import { bornesDuMois, moisVoisin } from "./calendrier.ts";
import { ajouterJours } from "./compteurs/periodes.ts";
import { estJourDeRepos, type JourService } from "./compteurs/variables.ts";
import { AUCUNE_COULEUR_CHOISIE, teinteDuJour, type CouleursPlanning, type TeinteCase } from "./couleurs-planning.ts";
import { resumerJour, type EvenementPeriode, type EvenementResume, type ResumeJour } from "./resume-jour.ts";
import { estEnPoste } from "./statistiques-presence.ts";

/** Période d'emploi : en dehors, aucune anomalie n'est signalée (comme les statistiques). */
export type PeriodeEmploi = { debutEmploi: string | null; finEmploi: string | null };

/** Anomalie d'une journée passée : signalée par une étoile, comme dans Gestor. */
export type Anomalie = "absence" | "retard" | "sortie_manquante";

export type JourPlanning = ResumeJour & {
  /** Théorique du profil (somme des plages fixes), ou null un jour de repos. */
  theoriqueMinutes: number | null;
  /** Un événement en heures ou en demi-journée touche ce jour. */
  aEvenementEnHeures: boolean;
  /** Événement écrit dans la case : le retenu, sinon celui saisi ce jour-là même s'il n'est pas décompté. */
  evenementAffiche: EvenementResume | null;
  estFutur: boolean;
  anomalies: Anomalie[];
  /** Couleur de la case : celle choisie pour le code (Administration > Apparence), sinon selon le type. */
  teinte: TeinteCase;
  /** Profil posé sur la journée depuis le Planning : identifiant de la ligne (repère, retrait), ou null. */
  profilJour: string | null;
};

/** Événement en heures ou en demi-journée de chaque jour touché (un seul gardé : la plus grande priorité). */
export type EvenementsPartiels = ReadonlyMap<string, EvenementResume>;

/**
 * Événement à montrer dans le Planning (13/12/2026, demande du responsable : un événement saisi
 * pour corriger une journée doit s'y voir, même si l'employé a pointé). Un repos reste un repos.
 */
function evenementAAfficher(journee: JourService, resume: ResumeJour, partiel: EvenementResume | undefined): EvenementResume | null {
  if (estJourDeRepos(journee)) return null;
  return resume.evenement ?? partiel ?? resume.nonValides[0] ?? null;
}

/** Cadre en pointillé : événement partiel, ou affiché sans être décompté (l'employé a pointé). */
export const estEnPointille = (jour: JourPlanning): boolean => jour.aEvenementEnHeures || (jour.evenementAffiche !== null && jour.evenement === null);

/**
 * Anomalies d'une journée : seulement pour un jour passé (aujourd'hui n'est pas terminé), sauf le
 * retard. `aEvenementPartiel` : un événement en heures ou en demi-journée touche ce jour.
 */
export function anomaliesDuJour(journee: JourService, resume: ResumeJour, aujourdhui: string, aEvenementPartiel = false): Anomalie[] {
  // Journée expliquée par un événement (journée entière, demi-journée ou heures, retenu ou non
  // validé) : plus aucune anomalie (demandes du responsable des 11/12 et 13/12/2026).
  if (journee.jour > aujourdhui || aEvenementPartiel || resume.evenement || resume.nonValides.length > 0) return [];
  const anomalies: Anomalie[] = [];
  const estPasse = journee.jour < aujourdhui;
  const estBadge = journee.horaire?.estBadge === true;
  if (estPasse && estBadge && journee.pointages.length === 0 && !resume.evenement) anomalies.push("absence");
  if ((resume.retardMinutes ?? 0) > 0) anomalies.push("retard");
  // Temps inconnu malgré des pointages : une sortie, ou un départ ou retour de pause, a été oublié.
  if (estPasse && estBadge && journee.pointages.length > 0 && resume.travailleMinutes === null) anomalies.push("sortie_manquante");
  return anomalies;
}

export function jourDePlanning(
  journee: JourService,
  evenements: readonly EvenementPeriode[],
  partiels: EvenementsPartiels,
  aujourdhui: string,
  emploi: PeriodeEmploi = { debutEmploi: null, finEmploi: null },
  couleurs: CouleursPlanning = AUCUNE_COULEUR_CHOISIE,
): JourPlanning {
  const resume = resumerJour(journee, evenements);
  const evenementAffiche = evenementAAfficher(journee, resume, partiels.get(journee.jour));
  return {
    ...resume,
    theoriqueMinutes: journee.horaire?.dureePrevue ?? null,
    aEvenementEnHeures: partiels.has(journee.jour),
    evenementAffiche,
    estFutur: journee.jour > aujourdhui,
    anomalies: estEnPoste(emploi, journee.jour) ? anomaliesDuJour(journee, resume, aujourdhui, partiels.has(journee.jour)) : [],
    teinte: teinteDuJour({ ...resume, evenement: evenementAffiche }, couleurs),
    profilJour: journee.profilJour ?? null,
  };
}

/** Numéro de semaine ISO 8601 (la semaine 1 contient le premier jeudi de l'année). */
export function numeroSemaine(jour: string): number {
  const date = new Date(`${jour}T12:00:00Z`);
  const rangJour = (date.getUTCDay() + 6) % 7; // lundi = 0
  date.setUTCDate(date.getUTCDate() - rangJour + 3); // jeudi de la même semaine
  const premierJeudi = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const rangPremier = (premierJeudi.getUTCDay() + 6) % 7;
  premierJeudi.setUTCDate(premierJeudi.getUTCDate() - rangPremier + 3);
  return 1 + Math.round((date.getTime() - premierJeudi.getTime()) / (7 * 24 * 60 * 60 * 1000));
}

// Définis dans calendrier.ts (léger, partagé avec le calendrier du navigateur).
export { bornesDuMois, moisVoisin };

export type SemaineDuMois = { numero: number; debut: string; jours: (string | null)[] };

/** Semaines (lundi → dimanche) qui couvrent le mois ; les jours hors du mois valent null. */
export function semainesDuMois(mois: string): SemaineDuMois[] {
  const { debut, fin } = bornesDuMois(mois);
  const semaines: SemaineDuMois[] = [];
  for (let lundi = lundiDe(debut); lundi <= fin; lundi = ajouterJours(lundi, 7)) {
    const jours = Array.from({ length: 7 }, (_, rang) => ajouterJours(lundi, rang)).map((jour) => (jour >= debut && jour <= fin ? jour : null));
    semaines.push({ numero: numeroSemaine(lundi), debut: lundi, jours });
  }
  return semaines;
}


/** Lundi de la semaine d'un jour. */
export const lundiDe = (jour: string): string => ajouterJours(jour, -((new Date(`${jour}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Semaine entière qui commence le lundi donné. */
export const semaineDu = (lundi: string): SemaineDuMois => ({ numero: numeroSemaine(lundi), debut: lundi, jours: Array.from({ length: 7 }, (_, rang) => ajouterJours(lundi, rang)) });

/** Premier et dernier jour affichés selon la vue. */
export function bornesDeLaVue({ vue, semaine, mois, annee }: { vue: "hebdomadaire" | "mensuel" | "annuel"; semaine: string; mois: string; annee: number }): { debut: string; fin: string } {
  if (vue === "hebdomadaire") return { debut: semaine, fin: ajouterJours(semaine, 6) };
  return vue === "mensuel" ? bornesDuMois(mois) : { debut: `${annee}-01-01`, fin: `${annee}-12-31` };
}

export type TotauxPlanning = {
  joursPlanifies: number;
  theoriqueMinutes: number;
  travailleMinutes: number;
  absences: number;
  retards: number;
  joursAvecEvenement: number;
};

/** Totaux d'une semaine, d'un mois ou d'une année : seules les valeurs connues sont additionnées. */
export function totaliser(jours: readonly JourPlanning[]): TotauxPlanning {
  return jours.reduce<TotauxPlanning>(
    (totaux, jour) => ({
      joursPlanifies: totaux.joursPlanifies + (jour.theoriqueMinutes !== null ? 1 : 0),
      theoriqueMinutes: totaux.theoriqueMinutes + (jour.theoriqueMinutes ?? 0),
      travailleMinutes: totaux.travailleMinutes + (jour.travailleMinutes ?? 0),
      absences: totaux.absences + (jour.anomalies.includes("absence") ? 1 : 0),
      retards: totaux.retards + (jour.anomalies.includes("retard") ? 1 : 0),
      joursAvecEvenement: totaux.joursAvecEvenement + (jour.evenementAffiche ? 1 : 0),
    }),
    { joursPlanifies: 0, theoriqueMinutes: 0, travailleMinutes: 0, absences: 0, retards: 0, joursAvecEvenement: 0 },
  );
}

/** Code affiché dans une case du planning : l'événement affiché, sinon le profil, sinon null (repos). */
export const codeDuJour = (jour: JourPlanning): string | null => jour.evenementAffiche?.code ?? jour.profilCode;

/** Samedi ou dimanche. */
export const estWeekEnd = (jour: string): boolean => [0, 6].includes(new Date(`${jour}T12:00:00Z`).getUTCDay());
