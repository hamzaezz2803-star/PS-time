/**
 * Parcours de l'onglet pour le bouton Retour : les écrans ouverts, du plus ancien au plus récent,
 * chacun avec sa dernière adresse (filtres compris). Fonctions pures, testées dans parcours.test.ts.
 */
import { CHEMIN_ESPACE, CHEMIN_PLANNING } from "../constantes.ts";

const PARCOURS_MAX = 30;

/** Écran d'une adresse, sans ses choix : les vues du Planning (semaine, mois, année) sont un seul écran. */
function ecranDe(adresse: string): string {
  const chemin = adresse.split("?")[0];
  return chemin.startsWith(`${CHEMIN_PLANNING}/`) ? CHEMIN_PLANNING : chemin;
}

/**
 * Parcours après l'ouverture d'une adresse : changer un choix du même écran remplace son adresse,
 * revenir à un écran déjà ouvert efface ceux ouverts depuis, le tableau de bord recommence tout.
 */
export function suivreParcours(parcours: readonly string[], adresse: string): string[] {
  const ecran = ecranDe(adresse);
  if (ecran === CHEMIN_ESPACE) return [adresse];
  const rang = parcours.findIndex((etape) => ecranDe(etape) === ecran);
  const avant = rang === -1 ? parcours : parcours.slice(0, rang);
  return [...avant, adresse].slice(-PARCOURS_MAX);
}

/** Écran ouvert avant l'écran actuel, ou null. */
export const ecranPrecedent = (parcours: readonly string[]): string | null => parcours.at(-2) ?? null;
