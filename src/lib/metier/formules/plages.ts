/**
 * Fonctions PRES et ABSENCE des algorithmes (d'après les règles de calcul de Gestor) : minutes
 * présentes ou absentes entre deux heures, au choix dans un seul type de plage du profil horaire.
 * Fonctions pures, testées dans plages.test.ts.
 */
import { presenceEntre, type Presence } from "../compteurs/temps.ts";
import { TYPES_PLAGE, type Plage, type TypePlage } from "../profil-horaire.ts";

/** Ce que PRES et ABSENCE lisent d'une journée. */
export type JourneeLue = {
  /** Présences ; null sans pointage ou s'il en manque un. */
  presences: readonly Presence[] | null;
  /** Présences d'une journée finie ([] sans aucun pointage) ; null tant que l'absence n'est pas sûre. */
  presencesFinales: readonly Presence[] | null;
  /** Plages du profil horaire ; vide un jour sans horaire. */
  plages: readonly Plage[];
};

/** Noms des plages dans un algorithme : FIXE, VARIABLE, EXTREMITE, REPAS... */
const PLAGE_PAR_NOM = new Map<string, TypePlage>(TYPES_PLAGE.map((type) => [type.toUpperCase(), type]));
export const FONCTIONS_DE_PLAGE: ReadonlySet<string> = new Set(["PRES", "ABSENCE"]);
export const estNomDePlage = (nom: string) => PLAGE_PAR_NOM.has(nom);

/** Plages du type nommé, coupées entre deux heures. */
function plagesEntre(plages: readonly Plage[], nom: string, de: number, a: number): Presence[] {
  const type = PLAGE_PAR_NOM.get(nom);
  return plages
    .filter((plage) => plage.type === type)
    .map(({ debut, fin }) => ({ debut: Math.max(debut, de), fin: Math.min(fin, a) }))
    .filter(({ debut, fin }) => fin > debut);
}

/** PRES(de, à[, plage]) : sans plage, toute la présence entre les deux heures. */
export function presenceLue({ presences, plages }: JourneeLue, de: number, a: number, plage: string | null): number | null {
  if (!presences) return null;
  if (plage === null) return presenceEntre(presences, de, a);
  return plagesEntre(plages, plage, de, a).reduce((total, { debut, fin }) => total + presenceEntre(presences, debut, fin), 0);
}

/** ABSENCE(de, à[, plage]) : minutes de la plage (fixe si elle n'est pas dite) sans présence. */
export function absenceLue({ presencesFinales, plages }: JourneeLue, de: number, a: number, plage: string | null): number | null {
  if (!presencesFinales) return null;
  return plagesEntre(plages, plage ?? "FIXE", de, a).reduce((total, { debut, fin }) => total + fin - debut - presenceEntre(presencesFinales, debut, fin), 0);
}
