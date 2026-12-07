/**
 * Suivi d'un compte (Administration > Utilisateurs) : période choisie et répartition de ses
 * actions. Fonctions pures, testées dans suivi-utilisateurs.test.ts.
 */
import { SUIVI_JOURS_DEFAUT, SUIVI_PERIODES_JOURS } from "../constantes.ts";

export type PeriodeSuivi = (typeof SUIVI_PERIODES_JOURS)[number];

/** Période lue dans l'URL (`?jours=`) ; une valeur inconnue reprend la période par défaut. */
export function lirePeriodeSuivi(valeur: string | undefined): PeriodeSuivi {
  const jours = Number(valeur);
  return SUIVI_PERIODES_JOURS.find((periode) => periode === jours) ?? (SUIVI_JOURS_DEFAUT as PeriodeSuivi);
}

export type PartRepartition<C extends string> = { cle: C; total: number; pourcentage: number };

/**
 * Répartition d'un total par catégorie, la plus fréquente d'abord (à égalité, l'ordre donné).
 * Les catégories vides sont retirées ; les pourcentages sont arrondis à l'unité.
 */
export function repartir<C extends string>(totaux: Record<C, number>, ordre: readonly C[]): PartRepartition<C>[] {
  const somme = ordre.reduce((total, cle) => total + totaux[cle], 0);
  if (somme === 0) return [];
  return ordre
    .filter((cle) => totaux[cle] > 0)
    .map((cle) => ({ cle, total: totaux[cle], pourcentage: Math.round((totaux[cle] / somme) * 100) }))
    .sort((a, b) => b.total - a.total);
}
