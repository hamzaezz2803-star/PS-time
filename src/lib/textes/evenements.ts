/** Textes des événements (motifs d'absence ou de présence). */
import { TEXTES_PROGRAMME } from "./programme";

/** Effet d'un événement sur la journée, partagé avec le Planning. */
export const EFFETS_LISIBLES = {
  presence: "Présence",
  presence_distance: "Présence à distance",
  absence_justifiee: "Absence justifiée",
  absence_non_payee: "Absence non payée",
} as const;

export const TEXTES_EVENEMENTS = {
  ...TEXTES_PROGRAMME.commun,
  titrePage: "Événements",
  chargement: "Chargement des événements...",
  titre: "Événements",
  total: (n: number) => (n <= 1 ? `${n} événement` : `${n} événements`),
  nouveau: "Nouvel événement",
  vide: "Aucun événement pour l'instant.",
  videAction: "Créez le premier avec « Nouvel événement ».",
  titreCreation: "Nouvel événement",
  titreModification: (nom: string) => `Modifier « ${nom} »`,
  titreSuppression: "Supprimer l'événement",
  explicationSuppression: "Cette action ne peut pas être annulée.",
  colonnes: { evenement: "Événement", saisie: "Saisie", priorite: "Priorité", paie: "Paie" },
  effets: EFFETS_LISIBLES,
  unites: { journee: "Journée", demi_journee: "Demi-journée", heures: "Heures" },
  dureeEnHeures: (heures: string) => `${heures} h`,
  prioritaire: "Neutralise le pointage",
  actif: "Actif",
  nonActif: "Non actif",
  soumisDroits: "Gestion des droits",
  /** Niveau lisible de la priorité, pour ne pas la dire par la couleur seule. */
  niveauxPriorite: { basse: "Basse", moyenne: "Moyenne", haute: "Haute" },
  nonTransmis: "Non transmis",
  sections: {
    general: "Informations générales",
    regles: "Règles",
    paie: "Interface paie",
  },
  champs: {
    code: "Code",
    nom: "Libellé",
    effet: "Effet",
    uniteSaisie: "Saisie",
    dureeHeures: "Nombre d'heures",
    estPrioritaireSurPointages: "Neutraliser le pointage",
    estSoumisDroits: "Cet événement est-il soumis à la gestion des droits ?",
    estVisiblePlanning: "Actif",
    priorite: "Priorité",
    valeurPriorite: "Valeur de la priorité",
    codePaie: "Code de paie",
  },
  cree: "Événement créé.",
  modifie: "Modifications enregistrées.",
  supprime: "Événement supprimé.",
  erreurs: {
    codeInvalide: "Saisissez 1 à 3 lettres ou chiffres, sans espace.",
    codeDejaPris: "Un événement utilise déjà ce code.",
    nomDejaPris: "Un événement porte déjà ce libellé.",
    nomVide: "Saisissez le libellé.",
    effetInvalide: "Choisissez l'effet de l'événement.",
    prioriteInvalide: "Saisissez un nombre entier entre 0 et 255.",
    codePaieInvalide: "20 caractères au plus : lettres, chiffres, « - » ou « _ ».",
    uniteInvalide: "Choisissez Journée, Demi-journée ou Heures.",
    dureeInvalide: "Saisissez un nombre d'heures de 0,5 à 24, par demi-heure.",
    utilise: "Cet événement est attribué à des employés (Absences et événements). Supprimez d'abord ces saisies, ou rendez-le non actif.",
  },
};
