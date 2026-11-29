/** Aides des graphiques du tableau de bord. Fonctions pures, testées dans graphiques.test.ts. */

/** Pas « ronds » possibles pour un axe : 1, 2, 5, 10, 20, 50... */
const PAS_RONDS = [1, 2, 5];

/**
 * Graduations d'un axe de 0 à au moins `maximum`, avec un pas rond (entier : on compte des
 * personnes ou des heures) et au plus `nombreMax` intervalles. Un maximum nul donne [0, 1].
 */
export function graduations(maximum: number, nombreMax = 4): number[] {
  if (!(maximum > 0)) return [0, 1];
  const brut = maximum / nombreMax;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas = Math.max(1, PAS_RONDS.map((facteur) => facteur * puissance).find((candidat) => candidat >= brut) ?? 10 * puissance);
  const nombre = Math.ceil(maximum / pas);
  return Array.from({ length: nombre + 1 }, (_, rang) => Math.round(rang * pas * 1e6) / 1e6);
}

/** Hauteur d'une valeur en % de l'axe (0 à 100). */
export const hauteurPourcent = (valeur: number, haut: number) => (haut > 0 ? Math.min(100, Math.max(0, (valeur / haut) * 100)) : 0);

/** Point d'une courbe : `x` en % de la largeur (centre de la colonne du jour), `y` en % depuis le haut. */
export type PointCourbe = { rang: number; x: number; y: number };

/**
 * Points d'une courbe, une colonne par valeur, coupés en segments là où la valeur manque (null :
 * jour sans personne attendu) : une donnée manquante n'est jamais tracée comme un zéro.
 */
export function segmentsCourbe(valeurs: readonly (number | null)[], haut: number): PointCourbe[][] {
  const segments: PointCourbe[][] = [];
  let courant: PointCourbe[] = [];
  valeurs.forEach((valeur, rang) => {
    if (valeur === null) {
      if (courant.length > 0) segments.push(courant);
      courant = [];
      return;
    }
    courant.push({ rang, x: ((rang + 0.5) / valeurs.length) * 100, y: 100 - hauteurPourcent(valeur, haut) });
  });
  if (courant.length > 0) segments.push(courant);
  return segments;
}

/** Moyenne des seules valeurs connues (null ignoré) ; null s'il n'y en a aucune. */
export function moyenneConnue(valeurs: readonly (number | null)[]): number | null {
  const connues = valeurs.filter((valeur): valeur is number => valeur !== null);
  return connues.length === 0 ? null : Math.round((connues.reduce((total, valeur) => total + valeur, 0) / connues.length) * 10) / 10;
}
