/** Textes du module Gestion des exceptions (pointages manuels). */

/**
 * Auteur affiché d'un pointage manuel (réunion du 01/12/2026) : jamais le nom de
 * l'administrateur. Le vrai auteur reste en base et dans Administration > Historique.
 */
export const AUTEUR_POINTAGE_MANUEL = "Id : (-1)";

export const TEXTES_EXCEPTIONS = {
  pointages: {
    titrePage: "Pointage manuel",
    chargement: "Chargement des pointages...",
    droits: "Votre compte n'a pas accès à cette page. Demandez-la au super administrateur.",
    titreListe: "Pointages saisis à la main",
    total: (n: number) => (n <= 1 ? `${n} pointage` : `${n} pointages`),
    nouveau: "Nouveau pointage",
    vide: "Aucun pointage manuel pour l'instant.",
    videAction: "Cliquez sur « Nouveau pointage » pour en ajouter un.",
    aucunResultat: "Aucun pointage ne correspond à ces critères.",
    colonnes: {
      employe: "Employé",
      matricule: "Matricule",
      departement: "Département",
      date: "Date",
      heure: "Heure",
      etat: "État",
      remarque: "Remarque",
      saisiPar: "Saisi par",
      actions: "Actions",
    },
    etats: {
      entree: "Entrée",
      sortie: "Sortie",
      debut_pause: "Début de pause",
      fin_pause: "Fin de pause",
      debut_mission: "Début de mission",
      fin_mission: "Fin de mission",
      debut_heures_sup: "Début heures sup.",
      fin_heures_sup: "Fin heures sup.",
    },
    filtres: {
      titre: "Filtrer les pointages",
      employe: "Employé (nom ou matricule)",
      jour: "Jour",
      rechercher: "Rechercher",
      effacer: "Effacer les filtres",
    },
    pagination: "Pagination des pointages",
    precedente: "Page précédente",
    suivante: "Page suivante",
    page: (page: number, total: number) => `Page ${page} sur ${total}`,
    supprimer: (nom: string) => `Supprimer le pointage de ${nom}`,
    // Fenêtre de saisie
    titreCreation: "Nouveau pointage manuel",
    sectionEmployes: "Employés concernés",
    sectionPointage: "Pointage",
    rechercher: "Rechercher un employé",
    filtreDepartement: "Département",
    tousDepartements: "Tous les départements",
    selectionnes: (n: number) => (n <= 1 ? `${n} sélectionné` : `${n} sélectionnés`),
    toutCocher: "Cocher les employés affichés",
    toutDecocher: "Tout décocher",
    aucunEmploye: "Aucun employé enregistré. Créez d'abord des employés dans Personnel > Personnes.",
    aucunEmployeTrouve: "Aucun employé ne correspond à cette recherche.",
    jour: "Date du pointage",
    heure: "Heure",
    etat: "État",
    remarque: "Remarque",
    enregistrer: "Enregistrer",
    enregistrerEtNouveau: "Enregistrer et nouveau",
    enregistrementEnCours: "Enregistrement...",
    annuler: "Annuler",
    fermer: "Fermer",
    resultatUn: (statut: string, service: string | null) => `Résultat : ${statut}${service ? ` (${service})` : ""}.`,
    resultatPlusieurs: (resume: string) => `Résultats : ${resume}.`,
    cree: (enregistres: number, doublons: number) =>
      `${enregistres <= 1 ? `${enregistres} pointage enregistré` : `${enregistres} pointages enregistrés`}` +
      (doublons > 0 ? ` (${doublons} déjà existant${doublons > 1 ? "s" : ""}, ignoré${doublons > 1 ? "s" : ""}).` : "."),
    // Suppression
    titreSuppression: "Supprimer ce pointage ?",
    confirmerSuppression: (nom: string) => `Supprimer le pointage de ${nom} ?`,
    explicationSuppression: "Le pointage disparaît des calculs de présence. Cette action est définitive.",
    oui: "Oui, supprimer",
    supprime: "Pointage supprimé.",
    erreurs: {
      employesVides: "Cochez au moins un employé.",
      tropDEmployes: (maximum: number) => `Pas plus de ${maximum} employés à la fois.`,
      employeIntrouvable: "Un des employés choisis n'existe plus. Rechargez la page.",
      jourInvalide: "Saisissez une date valide.",
      heureInvalide: "Saisissez une heure valide (HH:MM).",
      futur: "Un pointage ne peut pas être dans le futur.",
      etatInvalide: "Choisissez un état.",
      remarqueTropLongue: (maximum: number) => `La remarque ne doit pas dépasser ${maximum} caractères.`,
      introuvable: "Ce pointage n'existe plus. Rechargez la page.",
      echec: "Le pointage n'a pas pu être enregistré. Réessayez dans un instant.",
      echecSuppression: "Le pointage n'a pas pu être supprimé. Réessayez dans un instant.",
    },
  },
} as const;
