/**
 * Circuits de signature : quel circuit s'applique à une demande, et qui en signe chaque étape.
 * Fonctions pures, testées dans circuits.test.ts.
 */
import type { SIGNATAIRES_ETAPE } from "../constantes.ts";
import type { Signataires } from "./hierarchie.ts";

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

/** Qui signe une étape : un compte, la RH, ou personne (étape facultative passée). */
export type EtapeResolue = { signataire: TypeSignataire; par: "compte"; compteId: string } | { signataire: TypeSignataire; par: "rh" | "passee" };

/** Qui signe cette étape. Sans titulaire actif, une étape facultative est passée et une étape obligatoire revient à la RH. */
export function resoudreEtape({ signataire, compteId, estObligatoire }: EtapeCircuit, signataires: Signataires, comptesActifs: ReadonlySet<string>): EtapeResolue {
  if (signataire === "rh") return { signataire, par: "rh" };
  const titulaire = signataire === "compte" ? compteId : signataires[signataire];
  if (titulaire && comptesActifs.has(titulaire)) return { signataire, par: "compte", compteId: titulaire };
  return { signataire, par: estObligatoire ? "rh" : "passee" };
}

/** Étapes d'un circuit pour un employé ; si toutes sont passées, la RH décide. */
export function resoudreEtapes(etapes: readonly EtapeCircuit[], signataires: Signataires, comptesActifs: ReadonlySet<string>): EtapeResolue[] {
  const resolues = etapes.map((etape) => resoudreEtape(etape, signataires, comptesActifs));
  return resolues.every(({ par }) => par === "passee") ? [...resolues, { signataire: "rh", par: "rh" }] : resolues;
}

/** Même signataire deux fois dans le circuit (N+1, N+2, RH, ou le même compte). */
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
