import type { StatutEnrolement } from "@/lib/metier/badgeuses/envoi-employes";
import type { EtapeCircuit } from "@/lib/metier/circuits";
import type { EtapeSuivie } from "@/lib/metier/demandes-conges";
import type { Page } from "@/lib/metier/droits";
import type { ActionHistorique, ModuleHistorique, ObjetHistorique } from "@/lib/metier/historique";

/** Résultat explicite d'une opération qui peut échouer. */
export type Resultat<T> = { ok: true; donnees: T } | { ok: false; erreur: string };

export type IdentifiantsConnexion = {
  identifiant: string;
  motDePasse: string;
};

/** Réponse de la vérification « pstime » + mot de passe du jour (jamais de mot de passe). */
export type ResultatCodeInstallation = { ok: true; jeton: string } | { ok: false; message: string };

/** État de la fenêtre de création du premier compte. */
export type EtatPremierCompte = {
  erreursChamps?: Record<string, string>;
  message?: string;
  /** Identifiant saisi, réaffiché après une erreur (les mots de passe ne sont jamais renvoyés). */
  identifiantSaisi?: string;
  /** Identifiant créé, pré-rempli ensuite dans l'écran de connexion. */
  identifiantCree?: string;
};

export type ErreursChampsConnexion = Partial<
  Record<keyof IdentifiantsConnexion, string>
>;

export type ChangementMotDePasse = {
  actuel: string;
  nouveau: string;
  confirmation: string;
};

/** État renvoyé au formulaire de changement de mot de passe. Ne contient jamais de mot de passe. */
export type EtatChangementMotDePasse = {
  erreursChamps?: Partial<Record<keyof ChangementMotDePasse, string>>;
  message?: string;
};

/** État renvoyé par les formulaires d'un arbre (départements, postes...). */
export type EtatFormulaire<Champ extends string = string> = {
  erreursChamps?: Partial<Record<Champ, string>>;
  message?: string;
  /** Message de réussite, et identifiant de l'élément à sélectionner ensuite. */
  succes?: { message: string; idSelectionne: string | null };
};

export type EtatFormulaireDepartement = EtatFormulaire<"code" | "nom" | "niveauId" | "parentId" | "responsableId" | "siteId">;
export type EtatFormulairePoste = EtatFormulaire<"code" | "nom" | "ordre" | "parentId" | "siteId">;

/** Ligne de l'historique (traçabilité) : qui a fait quoi, sur quel élément, dans quel module, et quand. */
export type EntreeHistorique = {
  id: string;
  action: ActionHistorique;
  objet: ObjetHistorique;
  module: ModuleHistorique;
  libelle: string | null;
  lien: string | null;
  auteurId: string | null;
  auteurNom: string;
  auteurIdentifiant: string | null;
  creeLe: Date;
};

/** Notification de la cloche : qui a fait quoi, sur quel élément, et quand. */
export type Notification = {
  id: string;
  action: "creation" | "modification" | "suppression";
  objet: "site" | "departement" | "poste" | "employe" | "profil_horaire" | "rotation" | "groupe" | "affectation" | "regle_horaire" | "horaire_dynamique" | "pointage" | "pointage_distance" | "pointage_badgeuse" | "evenement" | "absence" | "demande_conge" | "droit_conge" | "compteur" | "utilisateur" | "mot_de_passe" | "apparence" | "entreprise" | "jour_ferie" | "niveau" | "circuit" | "remplacement" | "demande_a_signer" | "reponse_demande" | "remplacement_recu";
  libelle: string | null;
  lien: string | null;
  auteurId: string | null;
  auteurNom: string;
  creeLe: Date;
};

/** Pointage affiché en direct sur le tableau de bord (jamais de pièce d'identité ni de contact). */
/** Ligne de la gestion des utilisateurs (jamais de mot de passe ni d'e-mail interne). */
export type UtilisateurListe = {
  id: string;
  /** Identifiant, repris comme nom affiché dans les titres de fenêtre. */
  nom: string;
  identifiant: string;
  nomComplet: string;
  estSuperAdmin: boolean;
  estActif: boolean;
  doitChangerMotDePasse: boolean;
  modifieLe: Date;
  pages: Page[];
  /** Niveaux de signature cochés (N+1 à N+10). */
  niveauxSignature: number[];
  /** A utilisé l'application dans les dernières minutes (`EN_LIGNE_MINUTES`). */
  estEnLigne: boolean;
  /** Dernière connexion, dernière action et actions récentes (historique). */
  activite: { derniereConnexion: Date | null; derniereAction: Date | null; actionsPeriode: number };
};

/** Site (entreprise ou établissement), avec le nombre d'éléments qui y sont rattachés. */
export type Site = {
  id: string;
  nom: string;
  adresse: string | null;
  nombreDepartements: number;
  nombrePostes: number;
  nombreEmployes: number;
};

/** Département : élément d'arbre, rattaché ou non à un site. */
export type Departement = {
  id: string;
  nom: string;
  parentId: string | null;
  siteId: string | null;
  code: string;
  niveauId: string;
  /** Utilisateur responsable de l'unité, ou null. */
  responsableId: string | null;
  estActif: boolean;
};

/** Compte qui peut être responsable d'une unité : administrateur ou super administrateur, jamais un employé. */
export type ResponsablePossible = { id: string; nom: string; identifiant: string; estActif: boolean; niveauxSignature: string };

/** Circuit de signature : unité et événement concernés (null : tous), et étapes dans l'ordre. */
export type CircuitValidation = {
  id: string;
  departementId: string | null;
  evenementId: string | null;
  unite: string | null;
  evenementCode: string | null;
  evenementNom: string | null;
  etapes: EtapeCircuit[];
};

/** Type de niveau de l'organisation (Organisme, Direction...) ; `nom` = son libellé. */
export type Niveau = { id: string; nom: string; ordre: number; estActif: boolean; nombreUnites: number };

/** Poste (fonction) : élément d'arbre avec un numéro unique et un ordre d'affichage. */
export type Poste = {
  id: string;
  code: string;
  nom: string;
  ordre: number;
  parentId: string | null;
  siteId: string | null;
};

export type TypeEmploi = "cdi" | "cdd" | "interim" | "stage";
/** Ligne de la liste des employés (dates au format AAAA-MM-JJ). */
export type EmployeListe = {
  id: string;
  matricule: string;
  numeroBadge: string;
  prenom: string;
  nom: string;
  departement: string;
  poste: string | null;
  telephone: string | null;
  dateEmbauche: string | null;
  /** Date de la photo de profil (sert à rafraîchir l'image), null sans photo. */
  photoModifieeLe: Date | null;
};

/**
 * État du formulaire d'employé. Les clés des erreurs sont les noms des champs
 * (`matricule`, `information_<n>_libelle`...). `valeurs` réaffiche la saisie après une erreur.
 */
export type EtatFormulaireEmploye = {
  erreursChamps?: Record<string, string | undefined>;
  message?: string;
  succes?: string;
  valeurs?: Record<string, string>;
  /** Informations supplémentaires saisies, réaffichées après une erreur. */
  informations?: { libelle: string; valeur: string }[];
};

/** Fiche complète d'un employé (dates au format AAAA-MM-JJ, téléphone en E.164). */
export type EmployeDetail = {
  id: string;
  matricule: string;
  numeroBadge: string;
  prenom: string;
  nom: string;
  departementId: string;
  departement: string;
  posteId: string | null;
  poste: string | null;
  siteId: string | null;
  site: string | null;
  genre: string | null;
  typePieceIdentite: string | null;
  numeroPieceIdentite: string | null;
  telephone: string | null;
  email: string | null;
  typeEmploi: string | null;
  dateEmbauche: string | null;
  dateDebutEmploi: string | null;
  dateFinEmploi: string | null;
  /** Date de la photo de profil, null sans photo. */
  photoModifieeLe: Date | null;
  /** Pointage à distance et doigts prévus pour l'enrôlement (aucune donnée biométrique). */
  acces: import("@/lib/metier/acces-pointage").AccesPointage;
  /** Compte de connexion actif (pointage à distance), ou null. Jamais le mot de passe. */
  compte: { identifiant: string; motDePasseProvisoire: boolean } | null;
  informations: { libelle: string; valeur: string }[];
};

/** Calendrier (créneau horaire) : heures en minutes depuis minuit. */
export type Calendrier = {
  id: string;
  nom: string;
  debutMinutes: number;
  finMinutes: number;
  /** Pause de … à … (null toutes les deux = pas de pause). */
  pauseDebutMinutes: number | null;
  pauseFinMinutes: number | null;
  entreeAvantMinutes: number;
  entreeApresMinutes: number;
  sortieAvantMinutes: number;
  sortieApresMinutes: number;
  retardTolereMinutes: number;
  departAnticipeTolereMinutes: number;
  pointageEntreeObligatoire: boolean;
  pointageSortieObligatoire: boolean;
  heuresSupActives: boolean;
  heuresSupApresMinutes: number;
  heuresSupMinimumMinutes: number;
  heuresSupMaximumMinutes: number;
};

export type Groupe = {
  id: string;
  nom: string;
  description: string | null;
  /** Identifiants des employés membres. */
  membres: string[];
};

/** Employé proposé dans le choix des membres d'un groupe. */
export type EmployeSelection = {
  id: string;
  nomComplet: string;
  matricule: string;
  departementId: string;
  groupeId: string | null;
};

/**
 * Profil horaire : journée de 00:00 à 24:00 découpée en plages typées (vide pour un repos).
 * `nom` est le libellé affiché (« Journée 8 h ») ; `code` tient en 3 caractères (« J8 »).
 */
export type ProfilHoraire = {
  id: string;
  code: string;
  nom: string;
  type: "travail" | "repos";
  /** Faux : l'employé ne badge pas et est considéré présent. */
  estBadge: boolean;
  /** Durée de la pause repas : minimum et maximum (null = non contrôlé). */
  repasMinimumMinutes: number | null;
  repasMaximumMinutes: number | null;
  /** Fond du code dans le planning (`#rrggbb`), ou null : couleur par défaut. Absent quand non lu. */
  couleurFond?: string | null;
  /** Texte du code choisi dans Apparence, ou null : le plus lisible sur le fond. */
  couleurTexte?: string | null;
  plages: { debut: number; fin: number; type: "interdite" | "neutralisee" | "variable" | "extremite" | "fixe" | "repas" | "retard_tolere"; heureValidee?: number | null }[];
};

export type Rotation = {
  id: string;
  nom: string;
  type: "hebdomadaire" | "cycle";
  nombreJours: number;
  /** Profil horaire de chaque jour (numéro du jour → identifiant) ; absent = repos. */
  jours: Record<number, string>;
};

export type Affectation = {
  id: string;
  /** Nom affiché (cible et rotation), utilisé par les titres et confirmations. */
  nom: string;
  rotationId: string;
  rotation: string;
  groupeId: string | null;
  employeId: string | null;
  cible: string;
  dateDebut: string;
  dateFin: string | null;
};

/** Pointage saisi à la main, tel qu'affiché dans la liste. */
export type PointageListe = {
  id: string;
  employeId: string;
  /** Groupe actuel de l'employé (son affectation de groupe s'applique s'il n'en a pas en propre). */
  groupeId: string | null;
  prenom: string;
  nom: string;
  matricule: string;
  departement: string;
  photoModifieeLe: Date | null;
  /** Instant UTC du pointage. */
  horodatage: Date;
  etat: string;
  remarque: string | null;
};

/** Plage d'une règle de l'horaire dynamique : fenêtre du premier pointage, jours, profil appliqué. */
export type PlageRegleListe = {
  id: string;
  debut: number;
  fin: number;
  jours: number[];
  profilId: string;
  profilNom: string;
  profilCode: string;
  couleur: import("@/lib/constantes").CouleurRegle;
};

/** Règle de l'horaire dynamique, telle qu'affichée dans la liste. */
export type RegleHoraireListe = {
  id: string;
  code: string;
  libelle: string;
  /** « Code · libellé », sert au titre et à la recherche. */
  nom: string;
  estActif: boolean;
  plages: PlageRegleListe[];
  nombreEmployes: number;
};

/** Compteur tel qu'affiché dans la liste et le formulaire. */
export type Compteur = {
  id: string;
  code: string;
  /** Libellé (sert aussi de nom dans la liste commune). */
  nom: string;
  /** Nom court : V01 (variation du jour) et C01 (cumul) pour 1. */
  nomCourt: number;
  /** Formule de la variation du jour (V). */
  formule: string;
  /** Remise à zéro du cumul (C). */
  remiseCumul: import("@/lib/metier/compteurs/periodes").RemiseCumul;
  /** Code d'un événement soumis aux droits : le cumul part de son droit aux congés, sur sa période. */
  departDroit: string | null;
  unite: "minutes" | "heures" | "jours" | "nombre" | "pourcentage";
  description: string | null;
  estActif: boolean;
  version: number;
  /** Vrai tant que la formule du pack attend des données que PS Time ne calcule pas encore (activation refusée). */
  estAAdapter: boolean;
  /** Fiche du pack standard ; null pour un compteur créé par le client. */
  pack: FichePackCompteur | null;
};

/** Événement qui donne des variables aux formules : JOURS_<code>, MIN_<code> et, s'il est soumis aux droits, PRIS_<code>, SOLDE_<code>. */
export type CodeEvenementCompteur = { code: string; nom: string; estSoumisDroits: boolean };

/** Explication d'un compteur du pack standard (migration 0007). */
export type FichePackCompteur = {
  numero: number;
  famille: (typeof import("@/lib/constantes").FAMILLES_COMPTEUR)[number];
  fonctionnement: string | null;
  adaptation: string | null;
  remiseAZero: string | null;
};

/** Version passée ou actuelle d'un compteur (historique). */
export type VersionCompteur = {
  version: number;
  formule: string;
  remiseCumul: import("@/lib/metier/compteurs/periodes").RemiseCumul;
  departDroit: string | null;
  unite: string;
  auteur: string | null;
  date: string;
};

/** Un nombre, ou le message expliquant pourquoi il n'y en a pas. */
export type NombreAffiche = { valeur: number | null; message: string | null; /** Compteur non appliqué ce jour-là (jour d'application) : pas une erreur. */ estNonApplique?: boolean };

/** Variation du jour (V) et cumul (C) d'un compteur, prêts à afficher ; `debutCumul` : premier jour du cumul. */
export type ValeurAffichee = { idCompteur: string; variation: NombreAffiche; cumul: NombreAffiche; debutCumul: string | null };

/** Tout ce que montre l'écran Détail jour pour un employé et une date. */
export type DetailJour = {
  date: string;
  employe: { id: string; nomComplet: string; matricule: string; departement: string };
  horaire: {
    profilCode: string;
    profilNom: string;
    estDynamique: boolean;
    debutPrevu: number;
    finPrevue: number;
    dureePrevue: number;
    entree: number | null;
    sortie: number | null;
  } | null;
  pointages: {
    id: string;
    horodatage: string;
    /** Minute de la journée de service (au-delà de 1440 : le lendemain, service de nuit). */
    minutesService: number;
    etat: string;
    /** « badgeuse », « manuel » ou « distance ». */
    source: string;
    /** Badgeuse : « carte », « empreinte » ou « mot_de_passe », vide si inconnu. */
    moyen: string | null;
    remarque: string | null;
    /** Pointage à distance : appareil, position (si exigée) et photo (gardée 90 jours). */
    appareil: string | null;
    position: { latitude: number; longitude: number } | null;
    aPhoto: boolean;
    statut: import("@/lib/metier/statut-pointage").StatutPointage;
  }[];
  /** Service de nuit dont minuit est passé : entrée de la veille coupée à minuit (pointages automatiques). */
  nuitEntamee: boolean;
  /** Absences et événements de l'employé ce jour-là. */
  evenements: EvenementDuJour[];
  compteurs: Compteur[];
  /** Variation (V) et cumul (C) de chaque compteur actif à la date. */
  valeurs: ValeurAffichee[];
};

/** Ligne du Rapport des présences : premier pointage d'un employé un jour donné, et horaire reconnu. */
export type LigneRapportPresence = {
  employeId: string;
  matricule: string;
  nomComplet: string;
  departement: string;
  jour: string;
  /** Premier pointage, en minutes depuis minuit (heure de Casablanca). */
  minutes: number;
  /** Profil reconnu et couleur de la règle qui l'a reconnu, ou null. */
  profil: { code: string; nom: string; couleur: import("@/lib/constantes").CouleurRegle } | null;
};

/** Événement : motif d'absence ou de présence (congé, maladie, formation, mission...). */
export type Evenement = {
  id: string;
  code: string;
  nom: string;
  type: "absence" | "presence";
  /** Effet sur la journée : présence, présence à distance, absence justifiée ou non payée (le type en découle). */
  effet: import("@/lib/constantes").EffetEvenement;
  /** Journée, demi-journée ou heures (seule une saisie en heures accepte des heures dans les absences). */
  uniteSaisie: UniteSaisieEvenement;
  /** Durée prévue d'un événement en heures, en minutes ; vide pour une journée ou une demi-journée. */
  dureeMinutes: number | null;
  /** Vrai : l'événement reste retenu même si l'employé a pointé (ex. formation non badgée). */
  estPrioritaireSurPointages: boolean;
  /** Vrai : l'événement peut recevoir des droits aux congés. */
  estSoumisDroits: boolean;
  /** Texte libre qui explique l'événement, ou null. */
  description: string | null;
  /** « Actif » : proposé dans les saisies (Absences et événements) ; « Non actif » sinon. */
  estVisiblePlanning: boolean;
  /** De 0 à 255 : entre deux événements le même jour, le plus grand l'emporte. */
  priorite: number;
  /** Vide : non transmis à la paie. */
  codePaie: string | null;
};

export type UniteSaisieEvenement = "journee" | "demi_journee" | "heures";

/** Ligne de la liste « Absences et événements » : un événement attribué à un employé. */
/** Demande de congé, avec les décisions déjà prises (niveaux 1 à 3). */
export type DemandeConge = {
  id: string;
  employeId: string;
  prenom: string;
  nom: string;
  matricule: string;
  evenementCode: string;
  evenementNom: string;
  debut: string;
  fin: string;
  remarque: string | null;
  statut: "en_attente" | "validee" | "refusee";
  /** Rang de l'étape en cours (en attente), ou celui de la dernière décision. */
  niveau: number;
  creeParNom: string | null;
  creeLe: Date;
  etapes: EtapeDemande[];
};

/** Étape de signature d'une demande. `nom` : qui a signé ou doit signer (null : un super administrateur, ou étape passée). */
export type EtapeDemande = {
  ordre: number;
  signataire: EtapeCircuit["signataire"];
  etat: EtapeSuivie["etat"];
  nom: string | null;
  /** Compte qui doit signer une étape en cours ou à venir (null : un super administrateur, ou étape terminée). */
  compteId: string | null;
  /** Titulaire remplacé par le signataire. */
  pour: string | null;
  motif: string | null;
};

/** Remplacement en cours ou à venir : qui signe à la place du compte connecté, et quand. */
export type Remplacement = { id: string; nom: string; debut: string; fin: string };

export type AbsenceListe = {
  id: string;
  employeId: string;
  prenom: string;
  nom: string;
  matricule: string;
  departement: string;
  photoModifieeLe: Date | null;
  evenementCode: string;
  evenementNom: string;
  evenementType: "absence" | "presence";
  evenementId: string;
  debut: string;
  fin: string;
  /** Vides : journées entières. */
  debutMinutes: number | null;
  finMinutes: number | null;
  estDemiJournee: boolean;
  remarque: string | null;
  saisiPar: string | null;
  /** Affecté depuis le Planning : retiré là-bas, jamais modifié ici. */
  estJustification: boolean;
};

/** Événement d'un employé sur une journée (Détail jour). */
/** Événement proposé dans la barre du Planning (super administrateur) pour justifier une journée. */
/** Profil horaire proposé dans la carte du Planning, à poser sur une journée. */
export type ProfilPlanningBarre = {
  id: string;
  code: string;
  nom: string;
  estRepos: boolean;
  teinte: import("@/lib/metier/couleurs-planning").TeinteCase;
};

export type EvenementPlanningBarre = {
  id: string;
  code: string;
  nom: string;
  effet: import("@/lib/constantes").EffetEvenement;
  /** Couleur du code dans le planning (choisie dans Apparence, sinon selon le type). */
  teinte: import("@/lib/metier/couleurs-planning").TeinteCase;
};

export type EvenementDuJour = {
  /** Saisie (evenements_employes), pour la corriger depuis le Détail jour. */
  id: string;
  evenementId: string;
  code: string;
  nom: string;
  type: "absence" | "presence";
  priorite: number;
  neutralisePointage: boolean;
  effet: import("@/lib/constantes").EffetEvenement;
  /** Affecté à cette journée depuis le Planning par le super administrateur (l'emporte sur tout, sauf un repos). */
  estJustification: boolean;
  /** Journée entière : retenu ce jour-là (priorité, pointages) ou non validé ; null pour une saisie en heures ou en demi-journée. */
  estValide: boolean | null;
  debut: string;
  fin: string;
  debutMinutes: number | null;
  finMinutes: number | null;
  estDemiJournee: boolean;
  remarque: string | null;
};

/** Événement proposé dans la saisie des absences (affiché dans le planning). */
export type EvenementSaisissable = {
  id: string;
  code: string;
  nom: string;
  /** Seul un événement « Heures » se saisit en heures ; journée et demi-journée sont toujours possibles. */
  estSaisiEnHeures: boolean;
  estDemiJourneeParDefaut: boolean;
  /** Nombre d'heures proposé (événement « Heures »), en minutes. */
  dureeMinutes: number | null;
};

/** Absence qui consomme un droit aux congés : jours pris (passés) et prévus (à venir). */
export type AbsenceDuDroit = { id: string; debut: string; fin: string; pris: number; prevus: number; remarque: string | null };

/** Carte de la page « Droits aux congés » : un droit d'un employé, son bilan calculé et ses absences. */
export type DroitCongeListe = {
  id: string;
  employeId: string;
  prenom: string;
  nom: string;
  matricule: string;
  departement: string;
  photoModifieeLe: Date | null;
  evenementId: string;
  evenementCode: string;
  evenementNom: string;
  debut: string;
  fin: string;
  joursAcquis: number;
  joursReliquat: number;
  supplement1: number;
  supplement2: number;
  supplement3: number;
  uniteSaisie: UniteSaisieEvenement;
  /** Faux : droit provisoire (« À confirmer »). */
  estConfirme: boolean;
  /** Vrai : le solde restant passe sur la période suivante. */
  estReporte: boolean;
  /** Vrai : « Solde : positif » (une absence qui le rendrait négatif est refusée). */
  estBloquant: boolean;
  remarque: string | null;
  saisiPar: string | null;
  bilan: { total: number; acquis: number; report: number; pris: number; prevus: number; soldeAujourdhui: number; soldePrevisionnel: number };
  absences: AbsenceDuDroit[];
  piecesJointes: PieceJointeDroit[];
};

/** Pièce justificative d'un droit (sans son contenu, servi par sa propre route). */
export type PieceJointeDroit = { id: string; nomFichier: string; typeMime: string; tailleOctets: number };

/** Événement proposé pour un droit aux congés (événements de type absence). */
export type EvenementDroit = { id: string; code: string; nom: string };

/** Réponse de la route d'import d'une sauvegarde (Administration > Sauvegarde). */
export type ReponseImportSauvegarde = { ok: true; message: string; reconnexion: boolean } | { ok: false; message: string };

/** Badgeuse qui appelle le serveur (mode ADMS), dates en ISO. */
export type BadgeuseConnue = {
  id: string;
  numeroSerie: string;
  marque: import("@/lib/constantes").MarqueBadgeuse;
  /** Identifiants de l'appareil (Hikvision) : le mot de passe ne quitte jamais le serveur. */
  etatIdentifiants: import("@/lib/metier/badgeuses/identifiants-appareil").EtatIdentifiants;
  identifiantAppareil: string | null;
  modele: string | null;
  /** Fiche saisie par le super administrateur ; zone = département. */
  code: string | null;
  libelle: string | null;
  departementId: string | null;
  zone: string | null;
  version: string | null;
  adresse: string;
  estAutorisee: boolean;
  estEnLigne: boolean;
  dernierContactLe: string;
  dernierPassageLe: string | null;
  badgeInconnu: string | null;
  badgeInconnuLe: string | null;
  /** Dernier passage refusé : employé non autorisé sur cette badgeuse. */
  refus: { employe: string; le: string } | null;
  /** Personnes et empreintes en mémoire, null tant que la badgeuse n'a pas été lue. */
  nombrePersonnes: number | null;
  nombreEmpreintes: number | null;
  nombreBadges: number | null;
  /** Nouvelle adresse IP demandée, pas encore prise par la badgeuse. */
  changementAdresse: { adresse: string; statut: "en_attente" | "echec" } | null;
  /** Commandes que la badgeuse n'a pas encore traitées. */
  commandesEnAttente: number;
  /** Envoi des employés, null si aucun n'a été demandé. */
  envoi: EnvoiEmployes | null;
};

/** Règle ciblée telle qu'affichée : pour qui et de quand à quand (`nom` sert à la recherche et aux fenêtres). */
type RegleCibleeListe = { id: string; nom: string; typeCible: import("@/lib/metier/ciblage").TypeCible; cible: string; dateDebut: string; dateFin: string | null };

/** À qui et quels jours un compteur s'applique. */
export type AffectationCompteur = RegleCibleeListe & { compteur: string; nomCourt: number; jours: number[] };

/** Qui peut pointer sur une badgeuse. */
export type AutorisationBadgeuse = RegleCibleeListe & { badgeuse: string };

/** Badgeuse proposée dans la page Autorisations. */
export type BadgeuseChoisissable = { id: string; nom: string; marque: import("@/lib/constantes").MarqueBadgeuse; numeroSerie: string; zone: string | null; estRestreinte: boolean };

/** Avancement de l'envoi des employés à une badgeuse. */
export type EnvoiEmployes = { total: number; reussis: number; enCours: number; echecs: string[] };

export type { StatutEnrolement };

/** Badgeuses autorisées, ce qu'elles ont en mémoire pour un employé et ses doigts demandés (aucune donnée biométrique). */
export type EnrolementsEmploye = {
  badgeuses: {
    id: string;
    nom: string;
    marque: import("@/lib/constantes").MarqueBadgeuse;
    estEnLigne: boolean;
    lueLe: string | null;
    lectureEnCours: boolean;
    aBadge: boolean;
    /** Hikvision : visage enregistré. */
    aVisage: boolean;
    /** Doigts connus (ZKTeco) ; une Hikvision ne dit que le nombre d'empreintes. */
    doigts: number[];
    nombreEmpreintes: number;
  }[];
  doigts: { badgeuseId: string; doigt: number; statut: StatutEnrolement }[];
};
