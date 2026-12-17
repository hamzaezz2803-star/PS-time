/**
 * Horaire dynamique : chaque règle (code, libellé) a plusieurs plages « fenêtre + jours → profil ».
 * Pour un employé à qui une règle est donnée, le profil du jour est reconnu d'après l'heure de son
 * premier pointage, parmi les plages de sa règle seulement : deux règles peuvent donc avoir les
 * mêmes plages (demande du responsable du 17/12/2026). Fonctions pures, testées dans
 * horaire-dynamique.test.ts.
 */
import { jourDeSemaine } from "./programme.ts";

/** Jours de la semaine des règles : 1 = lundi … 7 = dimanche. */
export const JOURS_ISO = [1, 2, 3, 4, 5, 6, 7] as const;

/** Plage d'une règle. `estActif` : la règle est active. */
export type PlageDynamique = {
  id: string;
  regleId: string;
  /** Fenêtre du premier pointage, en minutes depuis minuit (fin exclue). */
  debut: number;
  fin: number;
  jours: number[];
  profilId: string;
  estActif: boolean;
};

/** Plage telle que saisie dans le formulaire d'une règle. */
export type PlageSaisie = Pick<PlageDynamique, "debut" | "fin" | "jours">;

/** Garde les jours valides (1 à 7), sans doublon, triés ; aucun jour = tous les jours. */
export function normaliserJours(jours: readonly number[]): number[] {
  const valides = JOURS_ISO.filter((jour) => jours.includes(jour));
  return valides.length > 0 ? valides : [...JOURS_ISO];
}

/** [1, 2, 3] donne « 123 » (forme enregistrée en base). */
export const joursVersTexte = (jours: readonly number[]): string => normaliserJours(jours).join("");

/** « 135 » donne [1, 3, 5]. */
export const texteVersJours = (texte: string): number[] => normaliserJours([...texte].map(Number));

/** Jour ISO d'une date du calendrier (AAAA-MM-JJ) : lundi = 1 … dimanche = 7. */
export const jourIso = (jour: string): number => jourDeSemaine(jour) + 1;

/** Deux plages se croisent si leurs fenêtres se recouvrent un même jour (fin exclue). */
export function plagesSeCroisent(a: PlageSaisie, b: PlageSaisie): boolean {
  return a.debut < b.fin && b.debut < a.fin && a.jours.some((jour) => b.jours.includes(jour));
}

/**
 * Rang de la première plage d'une même règle qui en croise une autre plus haut, ou null : dans
 * une règle, un premier pointage ne doit mener qu'à un seul profil.
 */
export function plageEnConflit(plages: readonly PlageSaisie[]): number | null {
  const rang = plages.findIndex((plage, i) => plages.slice(0, i).some((avant) => plagesSeCroisent(avant, plage)));
  return rang >= 0 ? rang : null;
}

/**
 * Plage qui reconnaît ce premier pointage (minute du jour) ce jour-là, parmi les plages de la
 * règle de l'employé. Il en faut exactement une : aucune ou plusieurs donnent null, pour ne jamais
 * inventer ni deviner un horaire.
 */
export function plageReconnue(plages: readonly PlageDynamique[], regleId: string, jour: string, minutePremierPointage: number): PlageDynamique | null {
  const numero = jourIso(jour);
  const candidates = plages.filter(
    (plage) =>
      plage.regleId === regleId && plage.estActif && plage.jours.includes(numero) && plage.debut <= minutePremierPointage && minutePremierPointage < plage.fin,
  );
  return candidates.length === 1 ? candidates[0] : null;
}

/** Clé « employé + jour » de la table des premiers pointages. */
export const clePremierPointage = (employeId: string, jour: string): string => `${employeId}|${jour}`;

/**
 * Premier pointage (minute locale) de chaque employé pour chaque jour, à partir de pointages
 * déjà convertis dans le fuseau de l'entreprise.
 */
export function premiersPointages(pointages: readonly { employeId: string; jour: string; minutes: number }[]): Map<string, number> {
  const premiers = new Map<string, number>();
  for (const pointage of pointages) {
    const cle = clePremierPointage(pointage.employeId, pointage.jour);
    const actuel = premiers.get(cle);
    if (actuel === undefined || pointage.minutes < actuel) premiers.set(cle, pointage.minutes);
  }
  return premiers;
}
