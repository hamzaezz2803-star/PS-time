/**
 * Entrées et sorties d'une journée de service : état proposé pour un nouveau pointage, contrôle
 * des séquences (jamais deux entrées ou deux sorties de suite), couples entrée / sortie et coupure
 * automatique à minuit d'un service de nuit. Fonctions pures, testées dans sequence-pointages.test.ts.
 */
import { MINUTES_PAR_JOUR } from "./programme.ts";

type EtatPresence = "entree" | "sortie";

/** Un pointage de la journée : `instant` sert seulement à l'ordre (minute de service ou horodatage). */
export type PointageSequence = { instant: number; etat: string };

const estPresence = (etat: string): etat is EtatPresence => etat === "entree" || etat === "sortie";
const presences = (pointages: readonly PointageSequence[]) => pointages.filter((pointage) => estPresence(pointage.etat)).sort((a, b) => a.instant - b.instant);

/** État d'un nouveau pointage à `instant` : Sortie si la dernière entrée ou sortie avant lui est une entrée, sinon Entrée. */
export function etatAutomatique(pointages: readonly PointageSequence[], instant: number): EtatPresence {
  const precedent = presences(pointages).findLast((pointage) => pointage.instant < instant);
  return precedent?.etat === "entree" ? "sortie" : "entree";
}

export type Incoherence = "deux_entrees" | "deux_sorties" | "sortie_sans_entree";

/**
 * Séquence incohérente créée par un nouveau pointage : même état que l'entrée ou la sortie juste
 * avant ou juste après, ou sortie sans aucune entrée avant elle. null si tout se suit.
 * Les autres états (pauses, missions, heures sup.) ne sont pas contrôlés.
 */
export function incoherence(pointages: readonly PointageSequence[], nouveau: PointageSequence): Incoherence | null {
  if (!estPresence(nouveau.etat)) return null;
  const liste = presences(pointages);
  const precedent = liste.findLast((pointage) => pointage.instant < nouveau.instant);
  const suivant = liste.find((pointage) => pointage.instant > nouveau.instant);
  const double = nouveau.etat === "entree" ? "deux_entrees" : "deux_sorties";
  if (precedent?.etat === nouveau.etat || suivant?.etat === nouveau.etat) return double;
  if (nouveau.etat === "sortie" && !precedent) return "sortie_sans_entree";
  return null;
}

/** Cases de la saisie d'une journée, dans l'ordre : Entrée, Sortie (pause), Retour (pause), Sortie. */
export const ETATS_CASES_JOURNEE = ["entree", "sortie", "entree", "sortie"] as const;

export type RefusJournee = Incoherence | "ordre" | "deja_pointe";

/**
 * Contrôle d'une journée saisie d'un coup : heures strictement croissantes, aucune à l'instant d'une
 * entrée ou sortie déjà pointée, et chaque nouveau pointage cohérent avec ses voisins dans la journée
 * finale (existants et nouveaux ensemble). Deux pointages déjà là ne sont pas recontrôlés.
 */
export function controlerJournee(existants: readonly PointageSequence[], nouveaux: readonly PointageSequence[]): { index: number; raison: RefusJournee } | null {
  const instantsPris = new Set(presences(existants).map((pointage) => pointage.instant));
  for (const [index, nouveau] of nouveaux.entries()) {
    if (index > 0 && nouveau.instant <= nouveaux[index - 1].instant) return { index, raison: "ordre" };
    if (instantsPris.has(nouveau.instant)) return { index, raison: "deja_pointe" };
  }
  for (const [index, nouveau] of nouveaux.entries()) {
    const raison = incoherence([...existants, ...nouveaux.filter((autre) => autre !== nouveau)], nouveau);
    if (raison) return { index, raison };
  }
  return null;
}

/**
 * Minute de service d'une heure saisie : pour un service de nuit, une heure avant `seuilLendemain`
 * (12 h avant le début prévu) est celle du lendemain. Sans seuil, l'heure telle quelle.
 */
export function minuteDeService(minutes: number, seuilLendemain: number | null): number {
  return seuilLendemain !== null && minutes < seuilLendemain ? minutes + MINUTES_PAR_JOUR : minutes;
}

/** Une borne d'un couple : minute de service (au-delà de 24:00 le lendemain) ; `estAutomatique` : coupure de minuit. */
export type Borne = { minutes: number; estAutomatique: boolean };
export type Couple = { numero: number; entree: Borne | null; sortie: Borne | null; dureeMinutes: number | null };

/** Sortie automatique affichée à 23:59 ; elle compte jusqu'à minuit (aucune minute perdue). */
export const MINUTE_SORTIE_AUTOMATIQUE = MINUTES_PAR_JOUR - 1;

const reel = (minutes: number): Borne => ({ minutes, estAutomatique: false });
const finEffective = (borne: Borne) => (borne.estAutomatique ? MINUTES_PAR_JOUR : borne.minutes);

/** Entrées et sorties réelles regroupées dans l'ordre : une entrée ouvre un couple, la sortie suivante le ferme. */
function couplesReels(pointages: readonly { minutes: number; etat: string }[]): Omit<Couple, "numero" | "dureeMinutes">[] {
  const couples: Omit<Couple, "numero" | "dureeMinutes">[] = [];
  for (const { instant: minutes, etat } of presences(pointages.map((pointage) => ({ instant: pointage.minutes, etat: pointage.etat })))) {
    const ouvert = couples.at(-1);
    if (etat === "sortie" && ouvert && ouvert.entree && !ouvert.sortie) ouvert.sortie = reel(minutes);
    else couples.push(etat === "entree" ? { entree: reel(minutes), sortie: null } : { entree: null, sortie: reel(minutes) });
  }
  return couples;
}

/**
 * Couples entrée / sortie de la journée de service, numérotés (Entrée 1, Sortie 1, Entrée 2...).
 * Un couple qui passe minuit est coupé par deux pointages automatiques, jamais enregistrés :
 * Sortie à 23:59 et Entrée à 00:00 le lendemain. `nuitEntamee` : service de nuit dont minuit est
 * passé ; une entrée de la veille encore sans sortie est alors coupée de la même façon.
 */
export function couplesDuJour(pointages: readonly { minutes: number; etat: string }[], nuitEntamee = false): Couple[] {
  const coupes = couplesReels(pointages).flatMap((couple) => {
    const { entree, sortie } = couple;
    const traverse = entree !== null && entree.minutes < MINUTES_PAR_JOUR && (sortie ? sortie.minutes > MINUTES_PAR_JOUR : nuitEntamee);
    if (!traverse) return [couple];
    return [
      { entree, sortie: { minutes: MINUTE_SORTIE_AUTOMATIQUE, estAutomatique: true } },
      { entree: { minutes: MINUTES_PAR_JOUR, estAutomatique: true }, sortie },
    ];
  });
  return coupes.map((couple, index) => ({
    ...couple,
    numero: index + 1,
    dureeMinutes: couple.entree && couple.sortie ? Math.max(0, finEffective(couple.sortie) - couple.entree.minutes) : null,
  }));
}

/** Temps des couples complets, réparti entre le jour même (avant minuit) et le lendemain. */
export function tempsParJour(couples: readonly Couple[]): { jour: number; lendemain: number } {
  return couples.reduce(
    (total, couple) => {
      if (couple.dureeMinutes === null || !couple.entree) return total;
      const cle = couple.entree.minutes >= MINUTES_PAR_JOUR ? "lendemain" : "jour";
      return { ...total, [cle]: total[cle] + couple.dureeMinutes };
    },
    { jour: 0, lendemain: 0 },
  );
}
