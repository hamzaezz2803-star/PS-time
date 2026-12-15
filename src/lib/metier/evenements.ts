/**
 * Événements : durée d'un événement en heures et saisies des employés. Fonctions pures,
 * testées dans evenements.test.ts.
 */
import { DEBUT_JOURNEE_SANS_HORAIRE_MINUTES, DUREE_EVENEMENT_MAX_MINUTES, DUREE_JOURNEE_SANS_HORAIRE_MINUTES, EFFETS_EVENEMENT, PAS_DUREE_EVENEMENT_MINUTES, PRIORITE_EVENEMENT_MAX, type EffetEvenement } from "../constantes.ts";
import { joursEntre } from "./programme.ts";

/** Effet lu en base (contrainte `check`), ramené à l'absence justifiée s'il était inconnu. */
export const lireEffet = (valeur: string): EffetEvenement => EFFETS_EVENEMENT.find((effet) => effet === valeur) ?? "absence_justifiee";

/** Effet d'un événement sur le calcul ; sans effet connu, celui qui découle de son type. */
export const effetDe = (evenement: { effet?: EffetEvenement; type: "absence" | "presence" }): EffetEvenement => evenement.effet ?? (evenement.type === "presence" ? "presence" : "absence_justifiee");

/**
 * Nombre d'heures saisi (« 2 », « 1,5 » ou « 1.5 ») en minutes, par demi-heure, de 30 min à 24 h.
 * Null si la saisie n'est pas un tel nombre.
 */
export function heuresEnMinutes(saisie: string): number | null {
  const texte = saisie.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(texte)) return null;
  const minutes = Math.round(Number(texte) * 60);
  const estValable = minutes >= PAS_DUREE_EVENEMENT_MINUTES && minutes <= DUREE_EVENEMENT_MAX_MINUTES && minutes % PAS_DUREE_EVENEMENT_MINUTES === 0;
  return estValable ? minutes : null;
}

export type NiveauPriorite = "basse" | "moyenne" | "haute";

/** Niveau lisible d'une priorité de 0 à `maximum`, par tiers : 0 à 84 basse, 85 à 169 moyenne, 170 et plus haute. */
export function niveauPriorite(valeur: number, maximum = PRIORITE_EVENEMENT_MAX): NiveauPriorite {
  const tiers = Math.round((maximum + 1) / 3);
  if (valeur < tiers) return "basse";
  return valeur < 2 * tiers ? "moyenne" : "haute";
}

/** Minutes en nombre d'heures lisible : 90 → « 1,5 ». */
export const minutesEnHeures = (minutes: number) => String(minutes / 60).replace(".", ",");

/**
 * Temps à effectuer selon le type de journée : la durée prévue du planning pour une journée
 * (8 h sans horaire), sa moitié pour une demi-journée, le nombre d'heures saisi sinon (null s'il
 * n'est pas valable). Mêmes durées que le placement des saisies.
 */
export function minutesAEffectuer(duree: "journees" | "demi_journee" | "heures", dureePrevueMinutes: number | null, heuresSaisies: string): number | null {
  const journee = dureePrevueMinutes && dureePrevueMinutes > 0 ? dureePrevueMinutes : DUREE_JOURNEE_SANS_HORAIRE_MINUTES;
  if (duree === "journees") return journee;
  if (duree === "demi_journee") return Math.round(journee / 2);
  return heuresEnMinutes(heuresSaisies);
}

/** Durée courte : 480 → « 8h », 270 → « 4h30 ». */
export function dureeCourte(minutes: number): string {
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)}h${reste ? String(reste).padStart(2, "0") : ""}`;
}

/**
 * Événement saisi pour un employé : journées entières du `debut` au `fin` (minutes vides), ou
 * heures de `debutMinutes` à `finMinutes` (fin exclue) sur un seul jour. `estDemiJournee` : ces
 * heures sont une demi-journée, qui vaut 0,5 jour.
 */
export type SaisieEvenement = { debut: string; fin: string; debutMinutes: number | null; finMinutes: number | null; estDemiJournee?: boolean };

/** Saisie dont seule la durée est connue (demi-journée, « 2 h ») : à placer dans la journée de chaque employé. */
export type SaisieAPlacer = SaisieEvenement & { estAPlacer?: boolean };

/** Demi-journée à placer : sa durée dépend de l'horaire de chaque employé (`placerDansLaJournee`). */
export const demiJourneeAPlacer = (jour: string): SaisieAPlacer => ({ debut: jour, fin: jour, debutMinutes: 0, finMinutes: DUREE_JOURNEE_SANS_HORAIRE_MINUTES / 2, estDemiJournee: true, estAPlacer: true });

/**
 * Place une saisie au début de l'horaire prévu (08:00 sans horaire), sans dépasser minuit. Une
 * demi-journée dure la moitié de la durée prévue (4 h sans horaire). Une saisie déjà placée ne change pas.
 */
export function placerDansLaJournee({ estAPlacer, ...saisie }: SaisieAPlacer, horaire: { debutPrevu: number; dureePrevue: number } | null): SaisieEvenement {
  if (!estAPlacer || saisie.debutMinutes === null || saisie.finMinutes === null) return saisie;
  const dureeJournee = horaire?.dureePrevue || DUREE_JOURNEE_SANS_HORAIRE_MINUTES;
  const duree = saisie.estDemiJournee ? Math.round(dureeJournee / 2) : saisie.finMinutes - saisie.debutMinutes;
  const debutMinutes = Math.max(0, Math.min(horaire?.debutPrevu ?? DEBUT_JOURNEE_SANS_HORAIRE_MINUTES, DUREE_EVENEMENT_MAX_MINUTES - duree));
  return { ...saisie, debutMinutes, finMinutes: debutMinutes + duree };
}

/** Deux saisies d'un même employé se chevauchent-elles (un jour en commun, et des heures en commun si les deux sont en heures) ? */
export function saisiesSeChevauchent(a: SaisieEvenement, b: SaisieEvenement): boolean {
  if (a.fin < b.debut || b.fin < a.debut) return false;
  if (a.debutMinutes === null || a.finMinutes === null || b.debutMinutes === null || b.finMinutes === null) return true;
  return a.debutMinutes < b.finMinutes && b.debutMinutes < a.finMinutes;
}

/** Vrai si la saisie couvre ce jour en entier (une saisie en heures ne couvre jamais la journée). */
export const couvreLaJournee = (saisie: SaisieEvenement, jour: string) => saisie.debutMinutes === null && saisie.debut <= jour && jour <= saisie.fin;

/** Nombre de jours d'une saisie, bornes comprises (1 pour une saisie en heures). */
export const nombreDeJours = (saisie: Pick<SaisieEvenement, "debut" | "fin">) => joursEntre(saisie.debut, saisie.fin) + 1;

/** Ce qui départage les événements qui tombent le même jour. */
/**
 * `estJustification` : affecté à cette journée depuis le Planning par le super administrateur
 * (réunion du 02/12/2026) ; `effet` : effet du type sur le calcul (absent : selon le type).
 */
export type EvenementCandidat = { priorite: number; neutralisePointage: boolean; estJustification?: boolean; effet?: EffetEvenement };

/**
 * Événement retenu (« validé ») un jour donné parmi ceux qui couvrent la journée entière : un
 * pointage l'emporte sur tout événement qui ne neutralise pas le pointage ; entre événements, la
 * plus grande priorité l'emporte (à égalité, le premier de la liste). Les autres restent « non
 * validés » : ils ne changent pas le statut du jour et ne consomment pas de droit aux congés.
 * Un jour de repos du planning, aucun n'est retenu : le repos l'emporte (rien n'est décompté).
 * Un événement affecté depuis le Planning (`estJustification`, un seul par jour) l'emporte sur
 * les pointages et sur tous les autres événements : il remplace le statut de la journée.
 * Null si aucun n'est retenu.
 */
export function evenementRetenu<T extends EvenementCandidat>(candidats: readonly T[], aPointe: boolean, estRepos = false): T | null {
  if (estRepos) return null;
  const justification = candidats.find((candidat) => candidat.estJustification);
  if (justification) return justification;
  let retenu: T | null = null;
  for (const candidat of candidats) {
    if (aPointe && !candidat.neutralisePointage) continue;
    if (retenu === null || candidat.priorite > retenu.priorite) retenu = candidat;
  }
  return retenu;
}
