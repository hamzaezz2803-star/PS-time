/**
 * Fêtes nationales du Maroc à date fixe. Les fêtes religieuses (Aïd al-Fitr, Aïd al-Adha,
 * 1er Moharram, Aïd al-Mawlid) dépendent de l'observation de la lune : elles se saisissent chaque
 * année, une fois annoncées. Fonctions pures, testées dans jours-feries.test.ts.
 */

type FeteNationale = { moisJour: string; nom: string; depuis?: number };

const FETES_NATIONALES: readonly FeteNationale[] = [
  { moisJour: "01-01", nom: "Nouvel An" },
  { moisJour: "01-11", nom: "Manifeste de l'Indépendance" },
  { moisJour: "01-14", nom: "Nouvel An amazigh", depuis: 2024 },
  { moisJour: "05-01", nom: "Fête du Travail" },
  { moisJour: "07-30", nom: "Fête du Trône" },
  { moisJour: "08-14", nom: "Allégeance d'Oued Eddahab" },
  { moisJour: "08-20", nom: "Révolution du Roi et du Peuple" },
  { moisJour: "08-21", nom: "Fête de la Jeunesse" },
  { moisJour: "10-31", nom: "Fête de l'Unité", depuis: 2026 },
  { moisJour: "11-06", nom: "Marche Verte" },
  { moisJour: "11-18", nom: "Fête de l'Indépendance" },
];

/** Fêtes nationales d'une année (AAAA-MM-JJ), dans l'ordre du calendrier. */
export function feriesNationaux(annee: number): { jour: string; nom: string }[] {
  return FETES_NATIONALES.filter((fete) => !fete.depuis || annee >= fete.depuis).map((fete) => ({ jour: `${annee}-${fete.moisJour}`, nom: fete.nom }));
}
