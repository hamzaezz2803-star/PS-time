/**
 * Cibles d'une règle (affectation d'un compteur, autorisation sur une badgeuse) : un employé, un
 * groupe OU un département avec ses sous-départements, pendant une période et, pour un compteur,
 * certains jours de la semaine. Sans aucune règle, tout le monde est concerné ; dès qu'il y en a
 * une, seulement ses cibles. Fonctions pures, testées dans ciblage.test.ts.
 */
import { idsAncetres, idsDescendants, type ElementArbre } from "./arbre.ts";
import { jourIso, texteVersJours } from "./horaire-dynamique.ts";

export const TYPES_CIBLE = ["departement", "groupe", "employe"] as const;
export type TypeCible = (typeof TYPES_CIBLE)[number];

/** Choix d'une cible à l'écran : des employés cochés, un groupe ou un département. */
export type ModeCible = "personne" | "groupe" | "departement";

export type Cible = { employeId: string | null; groupeId: string | null; departementId: string | null };
export type Periode = { dateDebut: string; dateFin: string | null };
export type RegleCiblee = Cible & Periode & { joursApplication?: string };

/** Place d'un employé : son groupe, son département et tous les départements au-dessus. */
export type SituationEmploye = { employeId: string; groupeId: string | null; departements: readonly string[] };

export function situationEmploye(employe: { id: string; groupeId: string | null; departementId: string }, departements: ElementArbre[]): SituationEmploye {
  return { employeId: employe.id, groupeId: employe.groupeId, departements: [employe.departementId, ...idsAncetres(departements, employe.departementId)] };
}

export function viseEmploye(cible: Cible, situation: SituationEmploye): boolean {
  if (cible.employeId !== null) return cible.employeId === situation.employeId;
  if (cible.groupeId !== null) return cible.groupeId === situation.groupeId;
  return cible.departementId !== null && situation.departements.includes(cible.departementId);
}

export const couvreJour = (periode: Periode, jour: string): boolean => periode.dateDebut <= jour && (periode.dateFin === null || jour <= periode.dateFin);

/** Employé concerné ce jour-là, quel que soit le jour de la semaine. Aucune règle : toujours. */
export function estConcerne(regles: readonly RegleCiblee[], situation: SituationEmploye, jour: string): boolean {
  return regles.length === 0 || regles.some((regle) => couvreJour(regle, jour) && viseEmploye(regle, situation));
}

/** Comme `estConcerne`, jour d'application compris. */
export function estAppliqueLeJour(regles: readonly RegleCiblee[], situation: SituationEmploye, jour: string): boolean {
  if (regles.length === 0) return true;
  const numero = jourIso(jour);
  return regles.some((regle) => couvreJour(regle, jour) && viseEmploye(regle, situation) && texteVersJours(regle.joursApplication ?? "").includes(numero));
}

const memeCible = (a: Cible, b: Cible) => a.employeId === b.employeId && a.groupeId === b.groupeId && a.departementId === b.departementId;

/** Vrai si une règle existante donne déjà tout ce que donnerait la nouvelle (même cible, période et jours compris). */
export function estDejaCouverte(nouvelle: RegleCiblee, existantes: readonly RegleCiblee[]): boolean {
  const jours = texteVersJours(nouvelle.joursApplication ?? "");
  return existantes.some((regle) => {
    const finCouverte = regle.dateFin === null || (nouvelle.dateFin !== null && nouvelle.dateFin <= regle.dateFin);
    const joursRegle = texteVersJours(regle.joursApplication ?? "");
    return memeCible(regle, nouvelle) && regle.dateDebut <= nouvelle.dateDebut && finCouverte && jours.every((jour) => joursRegle.includes(jour));
  });
}

/** Employés d'un groupe ou d'un département (sous-départements compris) ; aucun tant que rien n'est choisi. */
export function employesVises<T extends { departementId: string; groupeId?: string | null }>(mode: ModeCible, id: string, employes: readonly T[], departements: ElementArbre[]): T[] {
  if (id === "" || mode === "personne") return [];
  if (mode === "groupe") return employes.filter((employe) => employe.groupeId === id);
  const ids = new Set([id, ...idsDescendants(departements, id)]);
  return employes.filter((employe) => ids.has(employe.departementId));
}

/** Sélection mêlée : départements (sous-départements compris), groupes et employés cochés ensemble. */
export type SelectionCibles = { departements: ReadonlySet<string>; groupes: ReadonlySet<string>; employes: ReadonlySet<string> };

/** Employés couverts par une sélection mêlée, chacun une seule fois, dans l'ordre de la liste reçue. */
export function employesDeLaSelection<T extends { id: string; departementId: string; groupeId?: string | null }>(selection: SelectionCibles, employes: readonly T[], departements: ElementArbre[]): T[] {
  const unites = new Set([...selection.departements].flatMap((id) => [id, ...idsDescendants(departements, id)]));
  return employes.filter((employe) => selection.employes.has(employe.id) || unites.has(employe.departementId) || (employe.groupeId != null && selection.groupes.has(employe.groupeId)));
}
