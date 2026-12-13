/**
 * Repères de calendrier d'une journée pour les algorithmes : jour, mois, semaine et ancienneté.
 * Fonctions pures, testées dans calendrier-jour.test.ts.
 */
import { numeroSemaine } from "./periodes.ts";

const MOIS_PAR_AN = 12;

/** 1 = lundi ... 7 = dimanche. */
const numeroJourSemaine = (jour: string) => new Date(`${jour}T12:00:00Z`).getUTCDay() || 7;

export const reperesDuJour = (jour: string) => ({
  JOUR_SEMAINE: numeroJourSemaine(jour),
  JOUR_MOIS: Number(jour.slice(8, 10)),
  MOIS: Number(jour.slice(5, 7)),
  NUMERO_SEMAINE: numeroSemaine(jour),
});

/** Mois et années complets depuis l'embauche ; inconnus sans date d'embauche ou avant elle. */
export function anciennete(embauche: string | null, jour: string): { ANCIENNETE_MOIS: number | null; ANCIENNETE_ANNEES: number | null } {
  if (!embauche || jour < embauche) return { ANCIENNETE_MOIS: null, ANCIENNETE_ANNEES: null };
  const [anneeDebut, moisDebut, jourDebut] = embauche.split("-").map(Number);
  const [annee, mois, numero] = jour.split("-").map(Number);
  // Embauché le 31 : le mois est complet au dernier jour d'un mois plus court.
  const dernierDuMois = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  const estIncomplet = numero < Math.min(jourDebut, dernierDuMois);
  const total = (annee - anneeDebut) * MOIS_PAR_AN + mois - moisDebut - (estIncomplet ? 1 : 0);
  return { ANCIENNETE_MOIS: total, ANCIENNETE_ANNEES: Math.floor(total / MOIS_PAR_AN) };
}
