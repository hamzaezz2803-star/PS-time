/**
 * Signataires d'un employé d'après l'arbre des unités et les niveaux de signature cochés sur les
 * comptes (16/12/2026, demande du responsable) : N+k = premier responsable, en remontant depuis
 * l'unité de l'employé, dont le compte a le niveau k et n'est pas déjà signataire d'un niveau plus
 * bas (jamais deux signatures de la même personne). Un responsable désactivé ne compte pas.
 * Calculé à l'affichage, jamais stocké. Fonctions pures, testées dans hierarchie.test.ts.
 */
import { NIVEAUX_SIGNATURE } from "../constantes.ts";

export type UniteResponsable = { id: string; parentId: string | null; responsableId: string | null };
/** Compte du N+1 (rang 0) au N+10 (rang 9), null quand personne n'a ce niveau en remontant. */
export type Signataires = readonly (string | null)[];
/** Niveaux de signature cochés, par compte. */
export type NiveauxParCompte = ReadonlyMap<string, ReadonlySet<number>>;

export const AUCUN_SIGNATAIRE: Signataires = NIVEAUX_SIGNATURE.map(() => null);

/** Responsables actifs de l'unité puis de ses parentes, dans l'ordre (une boucle dans les données est coupée). */
function responsablesEnRemontant(unites: readonly UniteResponsable[], uniteId: string, comptesActifs: ReadonlySet<string>): string[] {
  const parId = new Map(unites.map((unite) => [unite.id, unite]));
  const vues = new Set<string>();
  const responsables: string[] = [];
  for (let unite = parId.get(uniteId); unite && !vues.has(unite.id); unite = unite.parentId ? parId.get(unite.parentId) : undefined) {
    vues.add(unite.id);
    if (unite.responsableId && comptesActifs.has(unite.responsableId)) responsables.push(unite.responsableId);
  }
  return responsables;
}

/** N+1 à N+10 d'un employé de cette unité. */
export function signatairesDeLUnite(unites: readonly UniteResponsable[], uniteId: string, comptesActifs: ReadonlySet<string>, niveaux: NiveauxParCompte): Signataires {
  const responsables = responsablesEnRemontant(unites, uniteId, comptesActifs);
  const dejaPris = new Set<string>();
  return NIVEAUX_SIGNATURE.map((niveau) => {
    const titulaire = responsables.find((compte) => !dejaPris.has(compte) && niveaux.get(compte)?.has(niveau)) ?? null;
    if (titulaire) dejaPris.add(titulaire);
    return titulaire;
  });
}

/** Rang du niveau d'un signataire « n3 » (3), ou null pour un compte précis. */
export function niveauDuSignataire(signataire: string): number | null {
  const correspondance = /^n(\d+)$/.exec(signataire);
  return correspondance ? Number(correspondance[1]) : null;
}

/** Niveaux lus dans la colonne « 1,2,10 » (valeurs hors de N+1 à N+10 ignorées). */
export function lireNiveaux(texte: string): Set<number> {
  return new Set(texte.split(",").map(Number).filter((niveau) => (NIVEAUX_SIGNATURE as readonly number[]).includes(niveau)));
}

/** Niveaux écrits pour la base : croissants, sans doublon, séparés par des virgules. */
export function ecrireNiveaux(niveaux: Iterable<number>): string {
  return [...new Set(niveaux)].filter((niveau) => (NIVEAUX_SIGNATURE as readonly number[]).includes(niveau)).sort((a, b) => a - b).join(",");
}

/**
 * Lignes à afficher pour un employé : chaque niveau trouvé (N+1, N+3...), avec le nom donné ;
 * sans aucun signataire, la ligne N+1 vide (« Sans responsable »).
 */
export function niveauxTrouves<T>(signataires: readonly (T | null)[] | undefined): { niveau: number; valeur: T | null }[] {
  const trouves = (signataires ?? []).flatMap((valeur, rang) => (valeur === null ? [] : [{ niveau: rang + 1, valeur }]));
  return trouves.length > 0 ? trouves : [{ niveau: 1, valeur: null }];
}
