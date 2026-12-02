/**
 * Glisser-déposer d'un événement dans le Planning (réunion du 01/12/2026) : la saisie entière
 * est décalée du nombre de jours entre la case prise et la case visée. Fonctions pures, testées
 * dans deplacement-evenement.test.ts.
 */
import { ajouterJours } from "./compteurs/periodes.ts";

const MILLISECONDES_PAR_JOUR = 86_400_000;

/** Décalage au-delà duquel le déplacement est refusé (une erreur de manipulation plus qu'une intention). */
export const DECALAGE_MAX_JOURS = 366;

export type Periode = { debut: string; fin: string };

/** Nombre de jours de `de` à `a` (négatif vers le passé). */
export const ecartEnJours = (de: string, a: string): number => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / MILLISECONDES_PAR_JOUR);

/**
 * Nouvelle période d'une saisie prise le jour `depuis` et déposée le jour `vers` : même durée,
 * décalée d'autant. Null si `depuis` n'est pas dans la saisie, si rien ne bouge ou si le décalage
 * dépasse DECALAGE_MAX_JOURS.
 */
export function periodeDeplacee(periode: Periode, depuis: string, vers: string): Periode | null {
  if (depuis < periode.debut || depuis > periode.fin) return null;
  const ecart = ecartEnJours(depuis, vers);
  if (ecart === 0 || Math.abs(ecart) > DECALAGE_MAX_JOURS) return null;
  return { debut: ajouterJours(periode.debut, ecart), fin: ajouterJours(periode.fin, ecart) };
}
