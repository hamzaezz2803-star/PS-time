/**
 * Jours du calendrier des compteurs (AAAA-MM-JJ, sans effet de fuseau) : décalage, semaine
 * (lundi → dimanche), mois, et début du cumul selon sa remise à zéro (mois et année comptables
 * qui commencent au premier jour du mois comptable de l'entreprise). Fonctions pures, testées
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

/** Premier jour du mois comptable saisi (« 26 ») : un entier de 1 à `maximum`, sinon null. */
export function lireJourDuMois(texte: string, maximum: number): number | null {
  if (!/^[0-9]{1,2}$/.test(texte.trim())) return null;
  const jour = Number(texte.trim());
  return jour >= 1 && jour <= maximum ? jour : null;
}

const deuxChiffres = (nombre: number) => String(nombre).padStart(2, "0");

/**
 * Premier jour du cumul qui contient `jour` : lundi ; pour le mois, le `premierJourMois` du mois
 * (ou du mois précédent s'il n'est pas encore atteint) ; pour l'année, le `premierJourMois` de
 * janvier (ou de janvier précédent). Avec 1 : 1er du mois et 1er janvier.
 */
export function debutDuCumul(jour: string, remise: RemiseCumul, premierJourMois = 1): string {
  if (remise === "SEMAINE") return semaineDe(jour).debut;
  const annee = Number(jour.slice(0, 4));
  const quantieme = deuxChiffres(premierJourMois);
  if (remise === "ANNEE") {
    const debut = `${annee}-01-${quantieme}`;
    return jour >= debut ? debut : `${annee - 1}-01-${quantieme}`;
  }
  const debut = `${jour.slice(0, 7)}-${quantieme}`;
  if (jour >= debut) return debut;
  const mois = Number(jour.slice(5, 7));
  return mois === 1 ? `${annee - 1}-12-${quantieme}` : `${annee}-${deuxChiffres(mois - 1)}-${quantieme}`;
}

/** Numéro de semaine ISO 8601 (la semaine 1 contient le premier jeudi de l'année). */
export function numeroSemaine(jour: string): number {
  const date = new Date(`${jour}T12:00:00Z`);
  const rangJour = (date.getUTCDay() + 6) % 7; // lundi = 0
  date.setUTCDate(date.getUTCDate() - rangJour + 3); // jeudi de la même semaine
  const premierJeudi = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const rangPremier = (premierJeudi.getUTCDay() + 6) % 7;
  premierJeudi.setUTCDate(premierJeudi.getUTCDate() - rangPremier + 3);
  return 1 + Math.round((date.getTime() - premierJeudi.getTime()) / (7 * 24 * 60 * 60 * 1000));
}
