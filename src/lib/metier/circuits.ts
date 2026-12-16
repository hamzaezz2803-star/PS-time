/**
 * Circuits de signature : quel circuit s'applique à une demande, et qui en signe chaque étape.
 * Fonctions pures, testées dans circuits.test.ts.
 */
import type { SIGNATAIRES_ETAPE } from "../constantes.ts";
import { niveauDuSignataire, type Signataires } from "./hierarchie.ts";

export type TypeSignataire = (typeof SIGNATAIRES_ETAPE)[number];
export type EtapeCircuit = { signataire: TypeSignataire; compteId: string | null; estObligatoire: boolean };
type Cible = { departementId: string | null; evenementId: string | null };

/** Circuit par défaut : toutes les unités, toutes les demandes. */
export const estCircuitParDefaut = (circuit: Cible): boolean => circuit.departementId === null && circuit.evenementId === null;

/**
 * Circuit d'une demande : dans l'unité de l'employé, celui de l'événement puis celui de toutes les
 * demandes ; sinon dans l'unité parente, et ainsi de suite ; enfin ceux de toutes les unités.
 */
export function circuitApplicable<C extends Cible>(
  circuits: readonly C[],
  unites: readonly { id: string; parentId: string | null }[],
  uniteId: string,
  evenementId: string | null,
): C | undefined {
  const parents = new Map(unites.map(({ id, parentId }) => [id, parentId]));
  // Unités déjà vues : une boucle dans les données ne bloque jamais le calcul.
  const chemin = new Set<string>();
  for (let id: string | null = uniteId; id !== null && !chemin.has(id); id = parents.get(id) ?? null) chemin.add(id);
  for (const departementId of [...chemin, null]) {
    const ici = circuits.filter((circuit) => circuit.departementId === departementId);
    const trouve = ici.find((circuit) => evenementId !== null && circuit.evenementId === evenementId) ?? ici.find((circuit) => circuit.evenementId === null);
    if (trouve) return trouve;
  }
  return undefined;
}

/**
 * Qui signe une étape : un compte, les super administrateurs (« admin » : étape obligatoire sans
 * titulaire actif, 16/12/2026, la RH n'existe plus), ou personne (étape facultative passée).
 */
export type EtapeResolue = { signataire: TypeSignataire; par: "compte"; compteId: string } | { signataire: TypeSignataire; par: "admin" | "passee" };

/** Titulaire d'une étape : le compte précis, ou le N+k de l'employé. */
function titulaireDe({ signataire, compteId }: Pick<EtapeCircuit, "signataire" | "compteId">, signataires: Signataires): string | null {
  const niveau = niveauDuSignataire(signataire);
  return niveau === null ? compteId : (signataires[niveau - 1] ?? null);
}

/** Qui signe cette étape. Sans titulaire actif, une étape facultative est passée et une étape obligatoire revient aux super administrateurs. */
export function resoudreEtape(etape: EtapeCircuit, signataires: Signataires, comptesActifs: ReadonlySet<string>): EtapeResolue {
  const titulaire = titulaireDe(etape, signataires);
  if (titulaire && comptesActifs.has(titulaire)) return { signataire: etape.signataire, par: "compte", compteId: titulaire };
  return { signataire: etape.signataire, par: etape.estObligatoire ? "admin" : "passee" };
}

/** Étapes d'un circuit pour un employé ; si toutes sont passées, la dernière revient aux super administrateurs. */
export function resoudreEtapes(etapes: readonly EtapeCircuit[], signataires: Signataires, comptesActifs: ReadonlySet<string>): EtapeResolue[] {
  const resolues = etapes.map((etape) => resoudreEtape(etape, signataires, comptesActifs));
  if (resolues.length === 0 || !resolues.every(({ par }) => par === "passee")) return resolues;
  return [...resolues.slice(0, -1), { signataire: resolues[resolues.length - 1].signataire, par: "admin" }];
}

/** Même signataire deux fois dans le circuit (même niveau, ou le même compte). */
export function aUnSignataireEnDouble(etapes: readonly Pick<EtapeCircuit, "signataire" | "compteId">[]): boolean {
  return new Set(etapes.map(({ signataire, compteId }) => `${signataire}:${compteId ?? ""}`)).size < etapes.length;
}

/** Liste avec l'élément déplacé d'un rang à un autre (glisser-déposer, flèches). */
export function deplacerElement<T>(liste: readonly T[], depuis: number, vers: number): T[] {
  if (depuis === vers || !(depuis in liste) || !(vers in liste)) return [...liste];
  const copie = [...liste];
  copie.splice(vers, 0, ...copie.splice(depuis, 1));
  return copie;
}
