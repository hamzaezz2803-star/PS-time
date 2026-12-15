/**
 * Exemples de compteurs prêts à copier (documentation des compteurs). Les résultats annoncés sont
 * vérifiés avec le vrai moteur de calcul dans exemples-compteurs.test.ts.
 */
import type { UniteCompteur } from "../metier/compteurs/format.ts";
import type { RemiseCumul } from "../metier/compteurs/periodes.ts";

export type EssaiExemple = {
  cas: string;
  resultat: number;
  valeurs?: Record<string, number>;
  /** Présence lue par PRES et ABSENCE, sur un horaire de 08:00 à 17:00, repas de 12:00 à 13:00. */
  presence?: { debut: number; fin: number };
};

export type ExempleCompteur = {
  code: string;
  nom: string;
  unite: UniteCompteur;
  remise: RemiseCumul;
  algorithme: string;
  essais: EssaiExemple[];
};

export const EXEMPLES_COMPTEURS: ExempleCompteur[] = [
  {
    code: "RETARD_10",
    nom: "Retard au-delà de 10 minutes",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Retard compté au-delà de 10 minutes }\nSI RETARD_MIN > 00:10 ALORS\n  J = RETARD_MIN - 00:10\nSINON\n  J = 0\nFINSI",
    essais: [
      { cas: "25 minutes de retard", valeurs: { RETARD_MIN: 25 }, resultat: 15 },
      { cas: "8 minutes de retard", valeurs: { RETARD_MIN: 8 }, resultat: 0 },
    ],
  },
  {
    code: "RETARD_PALIER",
    nom: "Retard par palier",
    unite: "minutes",
    remise: "MOIS",
    algorithme:
      "{ Jusqu'à 10 min : rien ; jusqu'à 30 min : 30 ; au-delà : 1 heure }\nSI RETARD_MIN <= 00:10 ALORS\n  J = 0\nSINON\n  SI RETARD_MIN <= 00:30 ALORS\n    J = 00:30\n  SINON\n    J = 01:00\n  FINSI\nFINSI",
    essais: [
      { cas: "12 minutes de retard", valeurs: { RETARD_MIN: 12 }, resultat: 30 },
      { cas: "45 minutes de retard", valeurs: { RETARD_MIN: 45 }, resultat: 60 },
    ],
  },
  {
    code: "PANIER",
    nom: "Prime de panier",
    unite: "nombre",
    remise: "MOIS",
    algorithme: "{ 1 panier par jour de 6 heures et plus ; 0 sans pointage }\nSI COALESCE(DUREE_VALIDEE_MIN, 0) >= 06:00 ALORS\n  J = 1\nSINON\n  J = 0\nFINSI",
    essais: [
      { cas: "8 heures validées", valeurs: { DUREE_VALIDEE_MIN: 480 }, resultat: 1 },
      { cas: "Aucun pointage", resultat: 0 },
    ],
  },
  {
    code: "NUIT_21_6",
    nom: "Heures de nuit",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Présence de 21:00 à 06:00 le lendemain (30:00) }\nJ = PRES(21:00, 30:00)",
    essais: [{ cas: "Présence de 22:00 à 06:00", presence: { debut: 1320, fin: 1800 }, resultat: 480 }],
  },
  {
    code: "DIM_FERIE",
    nom: "Travail du dimanche et des jours fériés",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Temps travaillé un dimanche ou un jour férié }\nSI JOUR_SEMAINE = 7 OU JOUR_FERIE = 1 ALORS\n  J = DUREE_TRAVAILLEE_MIN\nSINON\n  J = 0\nFINSI",
    essais: [
      { cas: "4 heures un dimanche", valeurs: { DUREE_TRAVAILLEE_MIN: 240, JOUR_SEMAINE: 7, JOUR_FERIE: 0 }, resultat: 240 },
      { cas: "8 heures un mardi", valeurs: { DUREE_TRAVAILLEE_MIN: 480, JOUR_SEMAINE: 2, JOUR_FERIE: 0 }, resultat: 0 },
    ],
  },
  {
    code: "SUP_JOUR",
    nom: "Heures au-delà de 8 heures par jour",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Temps badgé au-delà de 8 heures }\nJ = MAX(DUREE_TRAVAILLEE_MIN - 08:00, 0)",
    essais: [
      { cas: "9 h 30 travaillées", valeurs: { DUREE_TRAVAILLEE_MIN: 570 }, resultat: 90 },
      { cas: "7 heures travaillées", valeurs: { DUREE_TRAVAILLEE_MIN: 420 }, resultat: 0 },
    ],
  },
  {
    code: "SUP_SEMAINE",
    nom: "Heures au-delà de 44 heures par semaine",
    unite: "minutes",
    remise: "SEMAINE",
    algorithme:
      "{ T01 : semaine avant ce jour ; T02 : ce jour compris }\nT01 = TRAVAILLE_SEMAINE_AVANT_MIN\nT02 = T01 + COALESCE(DUREE_TRAVAILLEE_MIN, 0)\nJ = MAX(T02 - 44:00, 0) - MAX(T01 - 44:00, 0)",
    essais: [
      { cas: "40 heures avant, 8 heures ce jour", valeurs: { TRAVAILLE_SEMAINE_AVANT_MIN: 2400, DUREE_TRAVAILLEE_MIN: 480 }, resultat: 240 },
      { cas: "20 heures avant, 8 heures ce jour", valeurs: { TRAVAILLE_SEMAINE_AVANT_MIN: 1200, DUREE_TRAVAILLEE_MIN: 480 }, resultat: 0 },
    ],
  },
  {
    code: "DEPASS_QUART",
    nom: "Dépassement par quart d'heure",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Seuls les quarts d'heure complets comptent }\nJ = DIV(DEPASSEMENT_MIN, 15) * 15",
    essais: [{ cas: "Départ 44 minutes après la fin prévue", valeurs: { DEPASSEMENT_MIN: 44 }, resultat: 30 }],
  },
  {
    code: "ABS_HORAIRE",
    nom: "Absence pendant l'horaire",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Temps non pointé pendant les plages fixes }\nJ = ABSENCE(00:00, 48:00, FIXE)",
    essais: [{ cas: "Présence de 08:40 à 17:00, horaire de 08:00 à 17:00", presence: { debut: 520, fin: 1020 }, resultat: 40 }],
  },
  {
    code: "PAUSE_LONGUE",
    nom: "Pause au-delà d'une heure",
    unite: "minutes",
    remise: "MOIS",
    algorithme: "{ Pause pointée au-delà d'une heure }\nJ = MAX(DUREE_PAUSE_MIN - 01:00, 0)",
    essais: [{ cas: "Pause de 1 h 20", valeurs: { DUREE_PAUSE_MIN: 80 }, resultat: 20 }],
  },
  {
    code: "PONCTUEL",
    nom: "Jours sans retard",
    unite: "jours",
    remise: "MOIS",
    algorithme: "{ 1 par jour prévu, pointé et sans retard }\nSI A_HORAIRE = 1 ET PRESENT = 1 ET RETARD_MIN = 0 ALORS\n  J = 1\nSINON\n  J = 0\nFINSI",
    essais: [
      { cas: "Arrivée à l'heure", valeurs: { A_HORAIRE: 1, PRESENT: 1, RETARD_MIN: 0 }, resultat: 1 },
      { cas: "Absent", valeurs: { A_HORAIRE: 1, PRESENT: 0 }, resultat: 0 },
    ],
  },
  {
    code: "POINTS_ANCIEN",
    nom: "Points de présence selon l'ancienneté",
    unite: "nombre",
    remise: "MOIS",
    algorithme:
      "{ Jour travaillé : 2 points à partir de 2 ans, sinon 1 }\nSI PRESENT = 0 ALORS\n  J = 0\n  STOP\nFINSI\nSI ANCIENNETE_ANNEES >= 2 ALORS\n  J = 2\nSINON\n  J = 1\nFINSI",
    essais: [
      { cas: "Présent, 3 ans d'ancienneté", valeurs: { PRESENT: 1, ANCIENNETE_ANNEES: 3 }, resultat: 2 },
      { cas: "Absent", valeurs: { PRESENT: 0 }, resultat: 0 },
    ],
  },
];
