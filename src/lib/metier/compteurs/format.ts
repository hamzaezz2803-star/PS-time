/**
 * Unités des compteurs et affichage de leurs valeurs (format français, heures en 24 h).
 * Fonctions pures, testées dans format.test.ts.
 */
import { LANGUE_FORMATS } from "../../constantes.ts";
import type { RemiseCumul } from "./periodes.ts";

export const UNITES_COMPTEUR = ["minutes", "heures", "jours", "nombre", "pourcentage"] as const;
export type UniteCompteur = (typeof UNITES_COMPTEUR)[number];

const nombre = new Intl.NumberFormat(LANGUE_FORMATS, { maximumFractionDigits: 2 });

/** 90 donne « 1h 30 », -45 donne « -0h 45 » ; la valeur est arrondie à la minute. */
export function formaterMinutes(minutes: number): string {
  const total = Math.round(Math.abs(minutes));
  const signe = minutes < 0 && total > 0 ? "-" : "";
  return `${signe}${Math.floor(total / 60)}h ${String(total % 60).padStart(2, "0")}`;
}

/** Valeur lisible selon l'unité du compteur. */
export function formaterValeur(valeur: number, unite: UniteCompteur): string {
  switch (unite) {
    case "minutes":
      return formaterMinutes(valeur);
    case "heures":
      return `${nombre.format(valeur)} h`;
    case "jours":
      return `${nombre.format(valeur)} j`;
    case "pourcentage":
      return `${nombre.format(valeur)} %`;
    default:
      return nombre.format(valeur);
  }
}

/** Un compteur du pack « à adapter » le reste tant que sa formule n'a pas été réécrite. */
export function resteAAdapter(avant: { estAAdapter: boolean; formule: string }, formuleApres: string): boolean {
  return avant.estAAdapter && avant.formule.trim() === formuleApres.trim();
}

/** Ce qui fait une version d'un compteur : formule, unité et cumul (remise à zéro, départ). */
/** Nom court affiché : V01 (variation du jour) ou C01 (cumul), deux chiffres au moins. */
export const nomCourt = (numero: number, sorte: "V" | "C") => `${sorte}${String(numero).padStart(2, "0")}`;

export type ChampsVersion = { formule: string; unite: string; remiseCumul: RemiseCumul; departDroit: string | null };

/** Vrai si un changement oblige à créer une nouvelle version. */
export function changeLaVersion(avant: ChampsVersion, apres: ChampsVersion): boolean {
  return avant.formule !== apres.formule || avant.unite !== apres.unite || avant.remiseCumul !== apres.remiseCumul || avant.departDroit !== apres.departDroit;
}
