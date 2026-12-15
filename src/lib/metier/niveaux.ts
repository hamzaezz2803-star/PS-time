/**
 * Règles de l'organisation (unités et types de niveaux) : une unité est toujours à un niveau plus
 * bas que son unité parente (Organisme, puis Direction, puis Département, puis Service ; un étage
 * peut être sauté). Fonctions pures, testées dans niveaux.test.ts.
 */

export type NiveauOrdonne = { id: string; ordre: number };
export type UniteNiveau = { id: string; parentId: string | null; niveauId: string };
export type UniteActive = { id: string; parentId: string | null; estActif: boolean };

const ordreDe = (niveaux: readonly NiveauOrdonne[], niveauId: string | undefined) => niveaux.find(({ id }) => id === niveauId)?.ordre;

/** Niveau proposé pour une nouvelle unité : celui juste en dessous du parent, sinon le plus haut. */
export function niveauPropose<T extends NiveauOrdonne>(niveaux: readonly T[], niveauParentId: string | null): T | undefined {
  const tries = [...niveaux].sort((a, b) => a.ordre - b.ordre);
  if (niveauParentId === null) return tries[0];
  const ordreParent = ordreDe(niveaux, niveauParentId) ?? 0;
  return tries.find(({ ordre }) => ordre > ordreParent);
}

/** Ce qui empêche de donner ce niveau à l'unité : son parent n'est pas plus haut, ou une sous-unité n'est pas plus basse. */
export function conflitDeNiveau(
  unites: readonly UniteNiveau[],
  niveaux: readonly NiveauOrdonne[],
  unite: { id?: string; parentId: string | null; niveauId: string },
): "parent" | "enfants" | null {
  const ordre = ordreDe(niveaux, unite.niveauId) ?? 0;
  const parent = unites.find(({ id }) => id === unite.parentId);
  if (parent && (ordreDe(niveaux, parent.niveauId) ?? 0) >= ordre) return "parent";
  const enfants = unite.id ? unites.filter(({ parentId }) => parentId === unite.id) : [];
  return enfants.some(({ niveauId }) => (ordreDe(niveaux, niveauId) ?? 0) <= ordre) ? "enfants" : null;
}

/** Niveau avec lequel échanger sa place (le voisin du dessus ou du dessous), s'il existe. */
export function niveauVoisin<T extends NiveauOrdonne>(niveaux: readonly T[], id: string, sens: "monter" | "descendre"): T | undefined {
  const tries = [...niveaux].sort((a, b) => a.ordre - b.ordre);
  const position = tries.findIndex((niveau) => niveau.id === id);
  return position < 0 ? undefined : tries[position + (sens === "monter" ? -1 : 1)];
}

/** Deux niveaux voisins ne s'échangent que si aucune unité de l'un n'est rattachée à une unité de l'autre. */
export function peutEchanger(unites: readonly UniteNiveau[], niveauA: string, niveauB: string): boolean {
  const niveauDe = new Map(unites.map(({ id, niveauId }) => [id, niveauId]));
  return !unites.some(({ niveauId, parentId }) => {
    const niveauParent = parentId ? niveauDe.get(parentId) : undefined;
    return (niveauId === niveauA && niveauParent === niveauB) || (niveauId === niveauB && niveauParent === niveauA);
  });
}

/** Ce qui empêche de désactiver une unité (sous-unité active, employé en poste) ou de la réactiver (parent désactivé). */
export function conflitDEtat(unites: readonly UniteActive[], id: string, activer: boolean, employesEnPoste: number): "enfants" | "employes" | "parent" | null {
  if (activer) {
    const parentId = unites.find((unite) => unite.id === id)?.parentId;
    return unites.some((unite) => unite.id === parentId && !unite.estActif) ? "parent" : null;
  }
  if (unites.some((unite) => unite.parentId === id && unite.estActif)) return "enfants";
  return employesEnPoste > 0 ? "employes" : null;
}
