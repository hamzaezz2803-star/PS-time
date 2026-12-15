/** Libellé et règle de calcul de chaque variable des compteurs (aide de l'éditeur de formules). */
import type { VARIABLES_COMPTEURS } from "../metier/compteurs/variables.ts";

type NomVariable = (typeof VARIABLES_COMPTEURS)[number]["nom"];

export const TEXTES_VARIABLES: Record<NomVariable, { libelle: string; regle: string }> = {
  DUREE_PREVUE_MIN: { libelle: "Durée prévue", regle: "Somme des plages fixes du profil horaire du jour. Inconnue sans horaire." },
  DUREE_TRAVAILLEE_MIN: {
    libelle: "Temps badgé",
    regle: "Somme des présences réelles, pauses retirées (pause minimum du profil si elle n'a pas été pointée). Inconnu s'il manque un pointage.",
  },
  DUREE_VALIDEE_MIN: { libelle: "Temps validé", regle: "Même calcul avec les heures validées. Inconnu s'il manque un pointage." },
  DUREE_TOTALE_MIN: { libelle: "Temps total", regle: "Temps validé plus les événements de présence saisis en heures ou en demi-journée." },
  DEBIT_CREDIT_MIN: {
    libelle: "Débit / crédit",
    regle: "Temps validé moins prévu ; 0 pour un événement justifié ; moins le prévu pour une absence non justifiée ou non payée ; temps travaillé un jour de repos. Inconnu tant que la journée n'est pas finie.",
  },
  TRAVAILLE_SEMAINE_AVANT_MIN: {
    libelle: "Travaillé de la semaine avant ce jour",
    regle: "Temps badgés connus du lundi à la veille. Sert aux seuils de la semaine (ex. heures au-delà de 44 h).",
  },
  DEBIT_CREDIT_VEILLE_MIN: {
    libelle: "Débit / crédit de la veille",
    regle: "Débit / crédit de la veille ; inconnu s'il l'était.",
  },
  RETARD_MIN: { libelle: "Retard", regle: "Premier pointage après le début de la première plage fixe : l'écart, sinon 0." },
  AVANCE_MIN: { libelle: "Avance", regle: "Premier pointage avant le début de la première plage fixe : l'écart, sinon 0." },
  DEPART_ANTICIPE_MIN: { libelle: "Départ anticipé", regle: "Dernier pointage avant la fin de la dernière plage fixe : l'écart, sinon 0." },
  DEPASSEMENT_MIN: { libelle: "Dépassement", regle: "Dernier pointage après la fin de la dernière plage fixe : l'écart, sinon 0." },
  NB_POINTAGES: { libelle: "Nombre de pointages", regle: "Pointages de la journée (tous états confondus)." },
  DUREE_NUIT_MIN: { libelle: "Durée de nuit", regle: "Présence avant 6 h ou après 21 h. Inconnue s'il manque un pointage." },
  DUREE_ABSENCE_MIN: {
    libelle: "Durée d'absence",
    regle: "Événement d'absence retenu en journée entière (durée prévue du jour) plus les absences saisies en heures.",
  },
  DUREE_EVT_PRESENCE_MIN: {
    libelle: "Durée d'événement de présence",
    regle: "Événement de présence (mission, formation) retenu en journée entière (durée prévue du jour) plus ceux saisis en heures.",
  },
  JOURS_ABSENCE: { libelle: "Jour d'absence justifiée", regle: "1 si un événement d'absence est retenu en journée entière, sinon 0." },
  JOURS_NON_PAYES: { libelle: "Jour d'absence non payée", regle: "1 si l'événement retenu en journée entière a l'effet « Absence non payée », sinon 0." },
  DEBUT_PREVU_MIN: { libelle: "Début prévu", regle: "Début de la première plage fixe, en minutes depuis minuit (08:00 = 480)." },
  FIN_PREVUE_MIN: { libelle: "Fin prévue", regle: "Fin de la dernière plage fixe ; au-delà de 24:00 pour un service de nuit." },
  ARRIVEE_MIN: { libelle: "Arrivée", regle: "Heure du premier pointage. Se compare à une heure : ARRIVEE_MIN > 09:00." },
  DEPART_MIN: { libelle: "Départ", regle: "Heure du dernier pointage. Inconnue avec un seul pointage." },
  DUREE_PAUSE_MIN: { libelle: "Pause pointée", regle: "Temps entre les présences de la journée. Inconnue s'il manque un pointage." },
  JOUR_SEMAINE: { libelle: "Jour de la semaine", regle: "1 = lundi, 2 = mardi ... 7 = dimanche." },
  JOUR_MOIS: { libelle: "Jour du mois", regle: "De 1 à 31." },
  MOIS: { libelle: "Mois", regle: "1 = janvier ... 12 = décembre." },
  NUMERO_SEMAINE: { libelle: "Numéro de la semaine", regle: "De 1 à 53 (semaine du lundi au dimanche)." },
  ANCIENNETE_MOIS: { libelle: "Ancienneté en mois", regle: "Mois complets depuis la date d'embauche. Inconnue sans cette date." },
  ANCIENNETE_ANNEES: { libelle: "Ancienneté en années", regle: "Années complètes depuis la date d'embauche. Inconnue sans cette date." },
  JOUR_REPOS: { libelle: "Jour de repos", regle: "1 un jour de repos du planning ou un jour férié, sinon 0." },
  JOUR_FERIE: { libelle: "Jour férié", regle: "1 un jour férié qui tombe dans le planning, sinon 0." },
  A_HORAIRE: { libelle: "A un horaire", regle: "1 si un profil de travail est prévu ce jour-là (horaire dynamique ou rotation), sinon 0." },
  PRESENT: { libelle: "Présent", regle: "1 s'il y a au moins un pointage (ou un profil non badgé), sinon 0." },
  NB_JOURS: { libelle: "Jour", regle: "1 pour chaque jour : le cumul compte les jours écoulés." },
  NB_JOURS_PLANIFIES: { libelle: "Jour planifié", regle: "1 si le jour a un horaire de travail, sinon 0." },
  NB_JOURS_TRAVAILLES: { libelle: "Jour travaillé", regle: "1 si l'employé est présent, sinon 0." },
  NB_ABSENCES: { libelle: "Absence", regle: "1 si le jour est planifié sans aucun pointage (aujourd'hui compris), sinon 0." },
  NB_JOURS_INCOMPLETS: { libelle: "Jour incomplet", regle: "1 si l'employé est présent et qu'un pointage manque, sinon 0." },
};

/** Variables propres à chaque événement (code en majuscules). */
export const TEXTES_VARIABLES_CODES = {
  titre: "Par événement",
  aucun: "Aucun événement pour l'instant (Administration > Paramétrage > Événements).",
  jours: (nom: string) => ({ libelle: `Jours de ${nom}`, regle: "1 si cet événement est retenu en journée entière, sinon 0." }),
  minutes: (nom: string) => ({ libelle: `Durée de ${nom}`, regle: "Journée entière retenue (durée prévue du jour) plus les saisies en heures, en minutes." }),
  pris: (nom: string) => ({ libelle: `${nom} : pris`, regle: "Droit aux congés qui couvre le jour : consommé jusqu'à aujourd'hui, dans l'unité du droit. Inconnu sans droit." }),
  solde: (nom: string) => ({ libelle: `${nom} : solde`, regle: "Droit utilisable moins pris, dans l'unité du droit. Inconnu sans droit." }),
};
