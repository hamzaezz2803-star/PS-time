/**
 * Signataires d'un employé d'après l'arbre des unités : N+1 = responsable de son unité, N+2 =
 * premier responsable différent en remontant les unités parentes. Un responsable désactivé ne
 * compte pas. Calculé à l'affichage, jamais stocké. Fonctions pures, testées dans hierarchie.test.ts.
 */

export type UniteResponsable = { id: string; parentId: string | null; responsableId: string | null };
export type Signataires = { n1: string | null; n2: string | null };

/** Identifiants des comptes N+1 et N+2 d'un employé de cette unité (null : sans responsable). */
export function signatairesDeLUnite(unites: readonly UniteResponsable[], uniteId: string, comptesActifs: ReadonlySet<string>): Signataires {
  const parId = new Map(unites.map((unite) => [unite.id, unite]));
  const responsableActif = (unite: UniteResponsable) => (unite.responsableId && comptesActifs.has(unite.responsableId) ? unite.responsableId : null);
  const depart = parId.get(uniteId);
  if (!depart) return { n1: null, n2: null };
  const n1 = responsableActif(depart);
  // Unités déjà vues : une boucle dans les données ne bloque jamais la page.
  const vues = new Set([uniteId]);
  let unite = depart.parentId ? parId.get(depart.parentId) : undefined;
  while (unite && !vues.has(unite.id)) {
    const responsable = responsableActif(unite);
    if (responsable && responsable !== n1) return { n1, n2: responsable };
    vues.add(unite.id);
    unite = unite.parentId ? parId.get(unite.parentId) : undefined;
  }
  return { n1, n2: null };
}
