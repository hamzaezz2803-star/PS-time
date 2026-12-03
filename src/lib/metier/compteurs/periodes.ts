/**
 * Jours du calendrier des compteurs (AAAA-MM-JJ, sans effet de fuseau) : décalage, semaine
 * (lundi → dimanche), mois, et début du cumul selon sa remise à zéro. Fonctions pures, testées
 * dans compteurs.test.ts.
 */
import type { REMISES_CUMUL } from "../../constantes.ts";
import { jourDeSemaine } from "../programme.ts";

export type RemiseCumul = (typeof REMISES_CUMUL)[number];

const versDate = (jour: string) => new Date(`${jour}T12:00:00Z`);
const versJour = (date: Date) => date.toISOString().slice(0, 10);

/** Jour décalé de `nombre` jours (négatif pour reculer). */
export function ajouterJours(jour: string, nombre: number): string {
  const date = versDate(jour);
  date.setUTCDate(date.getUTCDate() + nombre);
  return versJour(date);
}

/** Tous les jours de `debut` à `fin` inclus (vide si fin < debut). */
export function joursEntre(debut: string, fin: string): string[] {
  const jours: string[] = [];
  for (let jour = debut; jour <= fin; jour = ajouterJours(jour, 1)) jours.push(jour);
  return jours;
}

/** Lundi et dimanche de la semaine du jour. */
export function semaineDe(jour: string): { debut: string; fin: string } {
  const lundi = ajouterJours(jour, -jourDeSemaine(jour));
  return { debut: lundi, fin: ajouterJours(lundi, 6) };
}

/** Premier et dernier jour du mois du jour. */
export function moisDe(jour: string): { debut: string; fin: string } {
  const date = versDate(jour);
  const dernier = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12));
  return { debut: `${jour.slice(0, 7)}-01`, fin: versJour(dernier) };
}

/** Premier jour du cumul qui contient `jour` : lundi, 1er du mois ou 1er janvier. */
export function debutDuCumul(jour: string, remise: RemiseCumul): string {
  if (remise === "SEMAINE") return semaineDe(jour).debut;
  if (remise === "MOIS") return moisDe(jour).debut;
  return `${jour.slice(0, 4)}-01-01`;
}
