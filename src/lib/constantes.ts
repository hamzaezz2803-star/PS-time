/** Longueur maximale d'une adresse e-mail (RFC 5321). */
export const LONGUEUR_MAX_EMAIL = 254;

/** Bornes des mots de passe (la borne haute est aussi celle de Better Auth). */
export const LONGUEUR_MIN_MOT_DE_PASSE = 10;
export const LONGUEUR_MAX_MOT_DE_PASSE = 128;

/** Une session dure une journée de travail, prolongée à chaque heure d'activité. */
export const DUREE_SESSION_SECONDES = 12 * 60 * 60;
export const PROLONGATION_SESSION_SECONDES = 60 * 60;

/** Limite des tentatives de connexion par adresse IP. */
export const TENTATIVES_CONNEXION_MAX = 5;
export const FENETRE_TENTATIVES_SECONDES = 60;

/** Identifiant de connexion : lettres minuscules, chiffres, « . », « - », « _ ». */
export const LONGUEUR_MIN_IDENTIFIANT = 3;
export const LONGUEUR_MAX_IDENTIFIANT = 50;
export const FORMAT_IDENTIFIANT = /^[a-z0-9._-]+$/;
/** La connexion se fait par identifiant : l'e-mail exigé par Better Auth est interne, jamais utilisé. */
export const DOMAINE_EMAIL_INTERNE = "utilisateurs.ps-time.invalid";

/**
 * Compte d'installation : « pstime » + mot de passe du jour (lib/metier/mot-de-passe-du-jour.ts).
 * Valable seulement tant qu'aucun utilisateur n'existe ; il ouvre la création du premier
 * administrateur, sans ouvrir de session.
 */
export const IDENTIFIANT_INSTALLATION = "pstime";
export const DUREE_JETON_INSTALLATION_SECONDES = 10 * 60;
/** Plafond commun à toutes les adresses IP : le mot de passe du jour n'a que 10 000 valeurs. */
export const TENTATIVES_INSTALLATION_MAX_PAR_JOUR = 30;
export const UN_JOUR_MILLISECONDES = 24 * 60 * 60 * 1000;

/** Grandes parties de l'application (menu, tableau de bord, notifications). */
export const MODULES = ["personnel", "planning", "presence", "etats"] as const;
/**
 * Pages qu'un super administrateur peut accorder une par une à un administrateur, rangées
 * par module dans l'ordre du menu. Même liste que la contrainte de la base (`autorisations_pages`).
 */
export const PAGES_PAR_MODULE = {
  personnel: ["sites", "departements", "postes", "personnes"],
  planning: ["planning", "consultation_evenements", "profils_horaires", "rotations", "horaire_dynamique", "groupes", "affectations"],
  presence: ["pointages_manuels", "evenements", "absences", "demandes_conges", "circuits_validation", "droits_conges", "compteurs", "detail_jour"],
  etats: ["etat_presences", "etat_evenements", "etat_conges", "etat_pointages", "rapport_presences"],
} as const;
export const PAGES = [...PAGES_PAR_MODULE.personnel, ...PAGES_PAR_MODULE.planning, ...PAGES_PAR_MODULE.presence, ...PAGES_PAR_MODULE.etats] as const;
/**
 * Pages retirées du menu et des droits proposés aux administrateurs. Vide depuis le 08/12/2026 :
 * « Absences et événements » revient comme Présence > Saisie des événements.
 */
export const PAGES_MASQUEES: readonly string[] = [];
export const CHEMIN_UTILISATEURS = "/administration/utilisateurs";
export const CHEMIN_APPARENCE = "/administration/apparence";
/** Informations de l'entreprise (Administration > Entreprise) et son logo, servi sans session (écran de connexion). */
export const CHEMIN_ENTREPRISE = "/administration/entreprise";
export const CHEMIN_JOURS_FERIES = "/administration/jours-feries";
export const LONGUEUR_MAX_NOM_FERIE = 100;
export const CHEMIN_LOGO_ENTREPRISE = "/logo-entreprise";
/** Logo réduit dans le navigateur (plus grand côté, proportions gardées), puis vérifié par le serveur. */
export const LOGO_ENTREPRISE_COTE_MAX_PIXELS = 512;
export const LOGO_ENTREPRISE_QUALITE_WEBP = 0.9;
/** 256 Ko : identique à la contrainte de la base (entreprise_logo). */
export const LOGO_ENTREPRISE_TAILLE_MAX_OCTETS = 262_144;
export const LONGUEUR_MAX_NOM_ENTREPRISE = 150;
export const LONGUEUR_MAX_ADRESSE_ENTREPRISE = 255;
/** Registre de commerce (ex. « Casablanca 123456 ») ; ICE : 15 chiffres ; IF et CNSS : chiffres seulement. */
export const LONGUEUR_MAX_RC = 40;
export const LONGUEUR_ICE = 15;
export const LONGUEUR_MAX_IDENTIFIANT_FISCAL = 15;
export const LONGUEUR_MAX_NUMERO_CNSS = 15;
/** Premier jour du mois comptable (1 = mois civil) : 28 au plus, pour exister chaque mois (même contrainte en base). */
export const PREMIER_JOUR_MOIS_DEFAUT = 1;
export const PREMIER_JOUR_MOIS_MAX = 28;
/** Apparence de l'application, choisie par le super administrateur (même liste que la base). */
export const THEMES = ["bleu", "emeraude", "ocean", "ardoise", "personnalise"] as const;
export const POLICES = ["hanken", "inter", "source_sans", "atkinson"] as const;
/** Taille de tout le texte de l'application (taille de base de la page). */
export const TAILLES_TEXTE = ["normale", "grande", "tres_grande"] as const;
export const THEME_PAR_DEFAUT = "bleu";
export const POLICE_PAR_DEFAUT = "hanken";
export const TAILLE_TEXTE_PAR_DEFAUT = "normale";
/** Menus de la barre de navigation : icônes et texte (quand la place le permet), ou texte seul. */
export const MODES_MENU = ["icones", "texte"] as const;
/** Hauteur des lignes des tableaux et des cases du planning (sur tablette et ordinateur). */
export const DENSITES = ["confortable", "compacte"] as const;
/** Couleurs des pages imprimées ou enregistrées en PDF. */
export const MODES_IMPRESSION = ["couleurs", "gris", "noir_blanc"] as const;
export const MODE_MENU_PAR_DEFAUT = "icones";
export const DENSITE_PAR_DEFAUT = "confortable";
export const MODE_IMPRESSION_PAR_DEFAUT = "couleurs";
/** Couleurs que le thème « Personnalisé » laisse choisir ; les autres nuances en sont déduites. */
export const COULEURS_PERSONNALISABLES = ["primaire", "marine", "accent", "fond"] as const;
/** Point de départ du thème personnalisé : les couleurs du thème Bleu PS Time (mêmes valeurs que globals.css). */
export const COULEURS_PERSONNALISEES_PAR_DEFAUT = { primaire: "#0b4fb3", marine: "#0a2463", accent: "#1aa3e8", fond: "#f6f9fd" } as const;
/** Texte secondaire des pages (même valeur que globals.css), pour vérifier sa lisibilité sur le fond choisi. */
export const COULEUR_TEXTE_SECONDAIRE = "#55627c";
/** Contraste minimal du texte courant (WCAG AA). */
export const CONTRASTE_MIN_TEXTE = 4.5;
export const LONGUEUR_MAX_NOM_UTILISATEUR = 100;
export const LIMITE_UTILISATEURS = 500;

/** Pages accessibles uniquement après connexion. */
export const CHEMIN_CONNEXION = "/connexion";
/** Ajouté à l'adresse de connexion après un changement de mot de passe (message de confirmation). */
export const PARAMETRE_MOT_DE_PASSE_CHANGE = "motDePasseChange";
export const CHEMIN_ESPACE = "/espace";
export const CHEMIN_CHANGER_MOT_DE_PASSE = "/changer-mot-de-passe";
export const CHEMIN_PROFIL = "/profil";
export const CHEMIN_A_PROPOS = "/a-propos";
/** Photo de profil du compte connecté (jamais celle d'un autre compte). */
export const CHEMIN_PHOTO_PROFIL = "/profil/photo";
/** Niveaux / Organisation : arbre des unités (table `departements`) et types de niveaux. */
export const CHEMIN_DEPARTEMENTS = "/administration/niveaux";

/** Sites (entreprises ou établissements) gérés par l'installation. */
export const CHEMIN_SITES = "/personnel/sites";
export const LIMITE_SITES = 500;
export const LONGUEUR_MAX_NOM_SITE = 100;
export const LONGUEUR_MAX_ADRESSE_SITE = 255;

/** Garde-fou de lecture : une entreprise a rarement plus de quelques dizaines de départements. */
export const LIMITE_DEPARTEMENTS = 1000;
export const LONGUEUR_MAX_NOM_DEPARTEMENT = 100;
export const LONGUEUR_MAX_CODE_UNITE = 20;
/** Types de niveaux (Organisme, Direction, Département, Service...). */
export const CHEMIN_CIRCUITS = "/administration/circuits";
/** Niveaux de signature cochés sur un compte : N+1 à N+10 (16/12/2026, demande du responsable). */
export const NIVEAUX_SIGNATURE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
/** Signataire d'une étape : N+1 à N+10 ou un compte précis (même liste que la base). */
export const SIGNATAIRES_ETAPE = ["n1", "n2", "n3", "n4", "n5", "n6", "n7", "n8", "n9", "n10", "compte"] as const;
export const ETAPES_CIRCUIT_MAX = 10;
export const LIMITE_CIRCUITS = 500;
export const NIVEAUX_MAX = 10;
export const LONGUEUR_MAX_LIBELLE_NIVEAU = 50;

/** Fuseau d'affichage par défaut au Maroc (les dates sont stockées en UTC). */
export const FUSEAU_HORAIRE = "Africa/Casablanca";
export const LANGUE_FORMATS = "fr-FR";

export const CHEMIN_POSTES = "/personnel/postes";
export const LIMITE_POSTES = 1000;
export const LONGUEUR_MAX_CODE_POSTE = 30;
export const LONGUEUR_MAX_NOM_POSTE = 100;
/** Ordre d'affichage d'un poste : le plus petit apparaît en premier ; par défaut, en dernier. */
export const ORDRE_POSTE_MIN = 0;
export const ORDRE_POSTE_MAX = 99999;
export const ORDRE_POSTE_DEFAUT = 99999;

export const CHEMIN_PERSONNES = "/personnel/personnes";
export const EMPLOYES_PAR_PAGE = 50;
export const LONGUEUR_MAX_RECHERCHE = 100;
/** Photo de profil : redimensionnée dans le navigateur, puis vérifiée par le serveur. */
export const PHOTO_COTE_PIXELS = 512;
export const PHOTO_QUALITE_WEBP = 0.85;
/** 512 Ko : identique à la contrainte de la base (photos_employes_taille). */
export const PHOTO_TAILLE_MAX_OCTETS = 524_288;
export const CHEMIN_PHOTO_EMPLOYE = (id: string) => `/personnel/personnes/photo/${id}`;
export const CHEMIN_EXPORT_EXCEL_PERSONNES = "/personnel/personnes/export-excel";
export const CHEMIN_IMPRESSION_PERSONNES = "/impression/personnes";
/** Garde-fou : nombre maximal d'employés dans un export (Excel ou PDF). */
export const EXPORT_EMPLOYES_MAX = 10000;
export const LONGUEUR_MAX_MATRICULE = 30;
export const LONGUEUR_MAX_NOM_EMPLOYE = 100;
/** Indicatif ajouté aux numéros saisis au format national (06..., 07..., 05...). */
export const INDICATIF_PAYS = "212";
export const TYPES_EMPLOI = ["cdi", "cdd", "interim", "stage"] as const;

/** Champs facultatifs créés par l'administrateur. */

export const LONGUEUR_MAX_NUMERO_BADGE = 30;
export const GENRES = ["homme", "femme"] as const;
/** Pièce d'identité : utile à la déclaration CNSS (obligation de l'employeur). */
export const TYPES_PIECE_IDENTITE = ["cin", "passeport", "carte_sejour"] as const;
export const LONGUEUR_MAX_NUMERO_PIECE = 30;
/** Informations supplémentaires propres à un employé (libellé + valeur). */
export const LIMITE_INFORMATIONS_EMPLOYE = 20;
export const LONGUEUR_MAX_LIBELLE_INFORMATION = 60;
export const LONGUEUR_MAX_VALEUR_INFORMATION = 255;

/** Module Programme (profils horaires, rotations, groupes, affectations). */
export const CHEMIN_PROFILS_HORAIRES = "/programme/profils-horaires";
/** Profil horaire : code de 3 caractères au plus (lettres et chiffres), 24 plages au plus. */
export const LONGUEUR_MAX_CODE_PROFIL = 3;
export const PLAGES_PAR_PROFIL_MAX = 24;
export const TYPES_PROFIL = ["travail", "repos"] as const;
/** Borne des durées de repas saisies (minutes). */
export const REPAS_MAX_MINUTES = 720;
export const CHEMIN_GROUPES = "/programme/groupes";
export const CHEMIN_ROTATIONS = "/programme/rotations";
export const CHEMIN_AFFECTATIONS = "/programme/affectations";
export const CHEMIN_HORAIRE_DYNAMIQUE = "/programme/horaire-dynamique";
export const LONGUEUR_MAX_NOM_PROGRAMME = 60;
export const LONGUEUR_MAX_DESCRIPTION_GROUPE = 255;
/** Garde-fou de lecture pour les listes du module (quelques dizaines en pratique). */
export const LIMITE_LISTE_PROGRAMME = 500;
/** Employés proposés dans le choix des membres d'un groupe. */
export const LIMITE_EMPLOYES_SELECTION = 2000;
export const TYPES_ROTATION = ["hebdomadaire", "cycle"] as const;
export const JOURS_ROTATION_MAX = 31;
export const JOURS_PAR_SEMAINE = 7;

/** Gestion des exceptions : pointages saisis à la main (corrections, tests). */
export const CHEMIN_POINTAGES_MANUELS = "/exceptions/pointages-manuels";
/** États d'un pointage, dans l'ordre d'une journée. */
export const ETATS_POINTAGE = [
  "entree",
  "sortie",
  "debut_pause",
  "fin_pause",
  "debut_mission",
  "fin_mission",
  "debut_heures_sup",
  "fin_heures_sup",
] as const;
export const SOURCES_POINTAGE = ["manuel", "badgeuse", "distance"] as const;
export const POINTAGES_PAR_PAGE = 50;
/**
 * Événements : motifs d'absence ou de présence (congé, maladie, formation, mission...).
 * Code de 3 caractères au plus, priorité de 0 à 255. Saisie à la journée, à la demi-journée
 * ou en heures (durée de 30 min à 24 h, par demi-heure).
 */
export const CHEMIN_EVENEMENTS = "/exceptions/evenements";
export const TYPES_EVENEMENT = ["absence", "presence"] as const;
/**
 * Effet d'un type d'événement sur le calcul de la journée (réunion du 02/12/2026). Le type
 * (absence ou présence) s'en déduit : les deux premiers sont des présences.
 */
export const EFFETS_EVENEMENT = ["presence", "presence_distance", "absence_justifiee", "absence_non_payee"] as const;
export type EffetEvenement = (typeof EFFETS_EVENEMENT)[number];
export const EFFETS_PRESENCE: readonly EffetEvenement[] = ["presence", "presence_distance"];
export const LONGUEUR_MAX_CODE_EVENEMENT = 3;
export const LONGUEUR_MAX_NOM_EVENEMENT = 60;
export const LONGUEUR_MAX_CODE_PAIE = 20;
export const PRIORITE_EVENEMENT_MAX = 255;
export const UNITES_SAISIE_EVENEMENT = ["journee", "demi_journee", "heures"] as const;

/** Moyen utilisé par l'employé sur la badgeuse. */
export const MOYENS_POINTAGE = ["carte", "empreinte", "mot_de_passe", "visage"] as const;
export type MoyenPointage = (typeof MOYENS_POINTAGE)[number];
/** Appareils hors badgeuse depuis lesquels un employé peut être autorisé à pointer. */
export const APPAREILS_POINTAGE = ["pc", "tablette", "telephone"] as const;
export type AppareilPointage = (typeof APPAREILS_POINTAGE)[number];
/**
 * Types de pointage à distance. La présence (entrée, sortie, pauses) est toujours accordée à un
 * employé autorisé ; la mission et les heures supplémentaires sont des droits cochés en plus.
 */
export const DROITS_POINTAGE_DISTANCE = ["mission", "heures_sup"] as const;
export type DroitPointageDistance = (typeof DROITS_POINTAGE_DISTANCE)[number];
export const ETATS_PAR_DROIT_POINTAGE: Record<DroitPointageDistance, readonly (typeof ETATS_POINTAGE)[number][]> = {
  mission: ["debut_mission", "fin_mission"],
  heures_sup: ["debut_heures_sup", "fin_heures_sup"],
};

/**
 * Espace de pointage de l'employé (compte créé avec le pointage à distance : identifiant et
 * mot de passe provisoire = son matricule). Photo réduite dans le navigateur, gardée 90 jours.
 */
export const CHEMIN_POINTAGE_EMPLOYE = "/pointage";
/** Demandes de congé de l'employé connecté (son espace). */
export const CHEMIN_MES_DEMANDES = "/pointage/demandes";
export const DEMANDES_EMPLOYE_PAR_MINUTE = 5;
export const CHEMIN_PHOTO_POINTAGE = (id: string) => `/presence/detail-jour/photo-pointage/${id}`;
export const PHOTO_POINTAGE_COTE_MAX_PIXELS = 640;
export const PHOTO_POINTAGE_QUALITE_JPEG = 0.8;
export const PHOTO_POINTAGE_TAILLE_MAX_OCTETS = 204_800;
export const CONSERVATION_PHOTOS_POINTAGE_JOURS = 90;
/** Précision GPS acceptée au plus (mètres) : au-delà, la position est trop vague pour être utile. */
export const PRECISION_POSITION_MAX_METRES = 100_000;
/** Délai d'attente de la géolocalisation du navigateur. */
export const DELAI_POSITION_MILLISECONDES = 20_000;
/** Pointages à distance par employé et par minute au plus (double clic, envoi répété). */
export const POINTAGES_DISTANCE_PAR_MINUTE = 3;
/** Zoom de la carte OpenStreetMap : demi-largeur du cadre autour de la position, en degrés. */
export const CARTE_DEMI_CADRE_DEGRES = 0.004;

/**
 * Doigts à enrôler sur la badgeuse, numérotés comme les badgeuses ZKTeco : 0 = auriculaire
 * gauche ... 4 = pouce gauche, 5 = pouce droit ... 9 = auriculaire droit. Aucune empreinte n'est
 * stockée par l'application : seulement la liste des doigts prévus.
 */
export const DOIGTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type Doigt = (typeof DOIGTS)[number];
/** Nombre de doigts conseillé (un de secours si le premier est blessé ou mal lu). */
export const DOIGTS_CONSEILLES = 2;

/** Couleurs proposées pour une règle d'horaire dynamique (palette fixe, contrastes vérifiés dans globals.css). */
export const COULEURS_REGLE = ["bleu", "vert", "orange", "rouge", "turquoise", "rose", "jaune", "ardoise"] as const;
export type CouleurRegle = (typeof COULEURS_REGLE)[number];

/** Catégories qui reçoivent une couleur par défaut dans le planning (Administration > Apparence, d'après Gestor). */
export const CATEGORIES_COULEUR_PLANNING = ["absence", "presence", "travail", "repos"] as const;
export type CategorieCouleurPlanning = (typeof CATEGORIES_COULEUR_PLANNING)[number];
/** Clés des couleurs par défaut dans la table parametres (fond et texte de chaque catégorie). */
export const CLES_COULEURS_PLANNING = CATEGORIES_COULEUR_PLANNING.flatMap((categorie) => [`planning_${categorie}_fond`, `planning_${categorie}_texte`]);
/** Nuancier de « Choix de la couleur » (couleurs du planning), 4 rangées de 8 ; noms dans lib/textes/apparence.ts. */
export const NUANCIER_PLANNING = [
  "#ffffff", "#e2e8f0", "#dbeafe", "#e0f2fe", "#ccfbf1", "#dcfce7", "#ecfccb", "#fef9c3",
  "#ffedd5", "#fee2e2", "#fce7f3", "#f5ebe0", "#94a3b8", "#60a5fa", "#38bdf8", "#2dd4bf",
  "#4ade80", "#a3e635", "#facc15", "#fb923c", "#f87171", "#f472b6", "#334155", "#1d4ed8",
  "#0a2463", "#115e59", "#166534", "#854d0e", "#9a3412", "#b91c1c", "#be185d", "#000000",
] as const;
export const COULEUR_REGLE_DEFAUT: CouleurRegle = "bleu";
/** Plages d'une règle d'horaire dynamique, au plus. */
export const PLAGES_REGLE_MAX = 12;
export const DUREE_EVENEMENT_MAX_MINUTES = 1440;
export const PAS_DUREE_EVENEMENT_MINUTES = 30;
/** Début et durée d'une journée sans horaire prévu (place d'une demi-journée ou de quelques heures). */
export const DEBUT_JOURNEE_SANS_HORAIRE_MINUTES = 480;
export const DUREE_JOURNEE_SANS_HORAIRE_MINUTES = 480;
export const LIMITE_EVENEMENTS = 500;
/**
 * Absences et événements des employés : un événement attribué à un ou plusieurs employés,
 * en journées entières (du ... au ...) ou en heures sur un seul jour.
 */
export const CHEMIN_ABSENCES = "/exceptions/absences";
/** Consultation > Événements : même liste que la saisie, en lecture seule (08/12/2026). */
export const CHEMIN_CONSULTATION_EVENEMENTS = "/consultation/evenements";
export const ABSENCES_PAR_PAGE = 50;
/** Une saisie couvre au plus un an (366 jours), bornes comprises. */
export const DUREE_MAX_ABSENCE_JOURS = 366;
export const LONGUEUR_MAX_REMARQUE_ABSENCE = 255;
/**
 * Droits aux congés (d'après la « Gestion des droits » de Gestor, simplifiée) : pour un employé,
 * un événement et une période, des jours acquis ; les absences saisies les consomment.
 */
export const CHEMIN_DROITS_CONGES = "/presence/droits-conges";
/** Demandes de congé (saisie, suivi) et leur signature d'après le circuit de l'unité. */
export const CHEMIN_DEMANDES_CONGES = "/presence/demandes-conges";
export const CHEMIN_VALIDATION_DEMANDES = "/presence/validation-demandes";
/** Statuts d'une demande de congé et décisions d'un validateur (mêmes listes que la base). */
export const STATUTS_DEMANDE = ["en_attente", "validee", "refusee"] as const;
export const DECISIONS_VALIDATION = ["validee", "refusee"] as const;
export const DEMANDES_PAR_PAGE = 50;
/** Demandes affichées à la fois dans Validation des demandes (les plus anciennes d'abord). */
export const DEMANDES_A_VALIDER_MAX = 200;
/** Demandes en attente relues pour un super administrateur, triées ensuite (étapes sans titulaire). */
export const DEMANDES_EN_ATTENTE_MAX = 2000;
export const LONGUEUR_MAX_MOTIF_REFUS = 255;
/** Remplacements en cours ou à venir d'un signataire absent. */
export const REMPLACEMENTS_MAX = 50;
export const DROITS_CONGES_PAR_PAGE = 50;
/** Jours acquis ou reliquat : de 0 à 366, par demi-journée (même borne que la base). */
export const JOURS_DROIT_MAX = 366;
export const LONGUEUR_MAX_REMARQUE_DROIT = 255;
/**
 * Pièces justificatives d'un droit aux congés : PDF, PNG, JPEG ou WebP (vérifiés par leur
 * signature), 2 Mo chacune, 5 par envoi et 10 par droit au plus. Jamais publiques.
 */
export const CHEMIN_PIECES_JOINTES_DROITS = "/presence/droits-conges/piece-jointe";
export const TYPES_PIECE_JOINTE = ["application/pdf", "image/png", "image/jpeg", "image/webp"] as const;
export const PIECE_JOINTE_TAILLE_MAX_OCTETS = 2_097_152;
export const PIECES_JOINTES_PAR_ENVOI_MAX = 5;
export const PIECES_JOINTES_PAR_DROIT_MAX = 10;
export const LONGUEUR_MAX_NOM_PIECE_JOINTE = 150;
/** Nombre maximal d'employés pointés en une seule saisie. */
export const LIMITE_EMPLOYES_POINTAGE = 500;
/** Cloche de notifications : nombre affiché, actualisation, durée de conservation. */
export const NOTIFICATIONS_AFFICHEES_MAX = 30;
/** Non lues comptées au plus (pastille « 99+ ») : la cloche est relue toutes les 5 secondes, compter au-delà ne sert à rien. */
export const NOTIFICATIONS_NON_LUES_MAX = 99;
/** Assez court pour qu'un pointage s'affiche en pop-up dès son arrivée. */
export const INTERVALLE_NOTIFICATIONS_MS = 5_000;
/** Pop-up d'un pointage : durée à l'écran (suspendue au survol et au clavier) et nombre affiché au plus. */
export const DUREE_POP_UP_POINTAGE_MS = 12_000;
export const POP_UPS_POINTAGE_MAX = 3;
export const CONSERVATION_NOTIFICATIONS_JOURS = 90;
export const LONGUEUR_MAX_LIBELLE_NOTIFICATION = 150;
/**
 * Historique (traçabilité) : toutes les actions de tous les comptes, visible par le super
 * administrateur. Gardé plus longtemps que les notifications ; même liste que la base.
 */
export const CHEMIN_HISTORIQUE = "/administration/historique";
export const ACTIONS_HISTORIQUE = ["creation", "modification", "suppression", "connexion", "deconnexion", "export"] as const;
export const MODULES_HISTORIQUE = ["personnel", "planning", "presence", "administration"] as const;
export const CONSERVATION_HISTORIQUE_JOURS = 365;
export const HISTORIQUE_PAR_PAGE = 50;
export const HISTORIQUE_JOURS_DEFAUT = 30;
export const HISTORIQUE_JOURS_MAX = 366;
/** Suivi d'un compte (Administration > Utilisateurs) : périodes proposées et dernières actions montrées. */
export const SUIVI_PERIODES_JOURS = [7, 30, 90] as const;
export const SUIVI_JOURS_DEFAUT = 30;
/** Un compte est « en ligne » s'il a utilisé l'application dans ces dernières minutes. */
export const EN_LIGNE_MINUTES = 5;
/** L'activité d'une session est notée en base au plus une fois par cet intervalle. */
export const ACTIVITE_NOTEE_SECONDES = 60;
/** Étapes montrées dans la frise du suivi (la suite : « Tout voir dans l'historique »). */
export const SUIVI_ACTIONS_MONTREES = 20;
export const CHEMIN_SUIVI_UTILISATEUR = (id: string) => `/administration/utilisateurs/suivi?compte=${id}`;
export const LONGUEUR_MAX_REMARQUE_POINTAGE = 255;
/** Un pointage manuel ne peut pas être dans le futur (petite marge pour l'horloge du poste). */
export const TOLERANCE_POINTAGE_FUTUR_MINUTES = 5;
/** Formules des compteurs : longueur, profondeur d'imbrication et nombre d'éléments maximum. */
export const FORMULE_LONGUEUR_MAX = 2000;
export const FORMULE_PROFONDEUR_MAX = 40;
export const FORMULE_NOEUDS_MAX = 500;
/** ROUND(x, n) : nombre de décimales accepté. */
export const FORMULE_DECIMALES_MAX = 10;
/**
 * Compteurs : nombre maximal de jours chargés en une fois. Le cumul remonte jusqu'à sa remise à
 * zéro (un an, ou la période d'un droit aux congés : 366 jours au plus), pour chaque jour de
 * l'historique (31 jours au plus), plus le début de leur semaine (6 jours).
 */
export const COMPTEURS_JOURS_MAX = 366 + 31 + 6;
/** Statistiques de présence du tableau de bord : périodes proposées (jours, aujourd'hui compris) et plafond d'employés. */
export const STATISTIQUES_PERIODES = [7, 14, 30] as const;
export const STATISTIQUES_PERIODE_DEFAUT = 7;
/** Anomalies à corriger (tableau de bord) : au plus ce nombre d'employés envoyés au navigateur, les plus récents. */
export const ANOMALIES_EMPLOYES_MAX = 200;
/** Anomalies à corriger : employés par page (demande du responsable du 11/12/2026). */
export const ANOMALIES_EMPLOYES_PAR_PAGE = 10;
/** Profil horaire : arrivée et départ libres autour de l'horaire, par défaut. */
export const MARGE_PROFIL_DEFAUT_MINUTES = 60;
export const DERNIERS_POINTAGES_MAX = 100;
export const STATISTIQUES_EMPLOYES_MAX = 2000;
/** Nombre de départements affichés dans le graphique ; les autres sont regroupés. */
export const STATISTIQUES_DEPARTEMENTS_MAX = 8;
export const CHEMIN_COMPTEURS = "/presence/compteurs";
export const CHEMIN_DOCUMENTATION_COMPTEURS = `${CHEMIN_COMPTEURS}/documentation`;
export const LIMITE_COMPTEURS = 500;
/** Lignes créées en un seul enregistrement (compteurs ou badgeuses × cibles). */
export const REGLES_CIBLEES_PAR_ENVOI_MAX = 2000;
/** Garde-fou de lecture des affectations de compteurs et des autorisations sur les badgeuses. */
export const LIMITE_REGLES_CIBLEES = 5000;
/** Lignes affichées d'un coup dans ces deux listes. */
export const REGLES_CIBLEES_PAR_PAGE = 50;
export const LONGUEUR_MAX_LIBELLE_COMPTEUR = 100;
export const LONGUEUR_MAX_DESCRIPTION_COMPTEUR = 500;
/** Description d'un événement (Paramétrage > Événements). */
export const LONGUEUR_MAX_DESCRIPTION_EVENEMENT = 500;
/**
 * Pack standard des compteurs (d'après la « Description des compteurs du Pack-Easy » de Gestor) :
 * inséré désactivé à l'installation par la migration 0007. Familles pour le regroupement à l'écran.
 */
export const FAMILLES_COMPTEUR = ["theorique", "presence", "debit_credit", "absences", "heures_sup", "conges", "autres"] as const;
/** Nom court d'un compteur (V01 pour la variation, C01 pour le cumul, comme dans Gestor) : numéro de 1 à 999. */
export const NOM_COURT_MAX = 999;
/** Remise à zéro du cumul (C) d'un compteur : chaque semaine (lundi), chaque mois ou chaque année. */
export const REMISES_CUMUL = ["SEMAINE", "MOIS", "ANNEE"] as const;
/** Travail de nuit (Code du travail marocain, art. 172 : de 21 h à 6 h), en minutes depuis minuit. */
export const NUIT_DEBUT_MINUTES = 21 * 60;
export const NUIT_FIN_MINUTES = 6 * 60;
export const CHEMIN_DETAIL_JOUR = "/presence/detail-jour";
/** Détail jour : pointages affichés au plus. */
export const DETAIL_POINTAGES_MAX = 200;
/** Rapport des présences (horaire dynamique) : chemins, période par défaut et maximale, lignes au plus. */
export const CHEMIN_RAPPORT_PRESENCES = "/programme/rapport-presences";
/**
 * Consultation > Planning (sur le modèle de Gestor) : planning hebdomadaire, mensuel ou annuel,
 * calculé à l'affichage (horaire prévu, événements, pointages). Une année = 366 jours au plus.
 */
export const CHEMIN_PLANNING = "/consultation/planning";
export const VUES_PLANNING = ["hebdomadaire", "mensuel", "annuel"] as const;
/** Planning affiché pour un employé, un département (sous-départements compris) ou un groupe. */
export const CIBLES_PLANNING = ["employe", "departement", "groupe"] as const;
/** Employés affichés au plus dans le planning d'un département ou d'un groupe. */
export const PLANNING_EQUIPE_MAX = 200;
export const CHEMIN_PLANNING_VUE = (vue: (typeof VUES_PLANNING)[number]) => `${CHEMIN_PLANNING}/${vue}`;
export const PLANNING_JOURS_MAX = 366;
export const CHEMIN_EXPORT_RAPPORT_PRESENCES = "/programme/rapport-presences/export-excel";
export const CHEMIN_IMPRESSION_RAPPORT_PRESENCES = "/impression/rapport-presences";
export const RAPPORT_JOURS_DEFAUT = 30;
export const RAPPORT_JOURS_MAX = 93;
export const RAPPORT_LIGNES_MAX = 5000;
/** Menu État : une page par rapport (/etats/presences...), son export Excel et sa version imprimable. */
export const CHEMIN_ETATS = "/etats";
export const CHEMIN_IMPRESSION_ETATS = "/impression/etats";
export const CHEMIN_ETAT = (etat: string) => `${CHEMIN_ETATS}/${etat}`;
export const CHEMIN_EXPORT_ETAT = (etat: string) => `${CHEMIN_ETATS}/${etat}/export-excel`;
export const CHEMIN_IMPRESSION_ETAT = (etat: string) => `${CHEMIN_IMPRESSION_ETATS}/${etat}`;
/** Lignes affichées à l'écran (l'export Excel ou PDF en contient jusqu'à RAPPORT_LIGNES_MAX). */
export const ETAT_LIGNES_ECRAN_MAX = 500;
/** Appareils > Badgeuses : détection sur le réseau local et synchronisation, rien en base. */
export const CHEMIN_APPAREILS = "/appareils";
export const CHEMIN_AUTORISATIONS_BADGEUSES = "/appareils/autorisations";
export const LONGUEUR_MAX_CODE_BADGEUSE = 10;
export const LONGUEUR_MAX_LIBELLE_BADGEUSE = 60;
/** Port réseau des badgeuses ZKTeco (TCP). */
export const PORT_BADGEUSE = 4370;
/** Marques de badgeuses dont PS Time relève les pointages (essayées sur un vrai appareil). */
/** Étiquettes montrées par badgeuse dans la liste des autorisations avant « Voir n de plus ». */
export const AUTORISATIONS_VISIBLES_PAR_BADGEUSE = 10;

export const MARQUES_BADGEUSES = ["zkteco", "hikvision"] as const;
export type MarqueBadgeuse = (typeof MARQUES_BADGEUSES)[number];
/** Terminaux Hikvision (ISAPI) : événements lus par pages, plafond par cycle (le reste au cycle suivant). */
export const EVENEMENTS_HIKVISION_PAR_PAGE = 30;
export const EVENEMENTS_HIKVISION_PAR_CYCLE_MAX = 3000;
/** Pages lues au plus par cycle (recherche par période : beaucoup d'anciennes lignes écartées). */
export const PAGES_HIKVISION_PAR_CYCLE_MAX = 1000;
export const DELAI_ISAPI_MS = 5000;
/** Découverte des terminaux Hikvision (SADP, multidiffusion UDP). */
export const PORT_SADP = 37020;
export const ADRESSE_SADP = "239.255.255.250";
export const DELAI_SADP_MS = 2000;
/** Ports qui trahissent d'autres marques de badgeuses : seulement détectées, pas encore relevées. */
export const PORTS_AUTRES_MARQUES: ReadonlyMap<number, "dahua" | "suprema" | "anviz"> = new Map([
  [37777, "dahua"],
  [51211, "suprema"],
  [5010, "anviz"],
]);
/** Attente d'une adresse pendant la recherche : une badgeuse du réseau local répond bien plus vite. */
export const DELAI_SONDAGE_BADGEUSE_MS = 700;
/** Attente d'une réponse d'une badgeuse déjà trouvée (connexion, lecture, réglage de l'heure). */
export const DELAI_REPONSE_BADGEUSE_MS = 4000;
/** Adresses essayées en même temps pendant la recherche. */
export const SONDAGES_SIMULTANES = 64;
/** Réseaux du serveur parcourus au plus (cartes réseau privées). */
export const RESEAUX_PARCOURUS_MAX = 4;
export const RECHERCHES_BADGEUSES_PAR_MINUTE = 4;
export const ACTIONS_BADGEUSE_PAR_MINUTE = 30;
/** Mode ADMS : une badgeuse est en ligne si elle a appelé le serveur depuis moins de deux minutes. */
export const DELAI_BADGEUSE_EN_LIGNE_MS = 120_000;
/** Actualisation de la page Badgeuses (page visible). */
export const ACTUALISATION_BADGEUSES_MS = 15_000;
/** Le dernier appel d'une badgeuse est réécrit en base au plus une fois par période. */
export const ECRITURE_CONTACT_BADGEUSE_MS = 20_000;
/** Appels d'une même adresse par minute, et taille d'un envoi lu, au plus. */
export const APPELS_BADGEUSE_PAR_MINUTE = 300;
export const ENVOI_BADGEUSE_MAX_OCTETS = 256 * 1024;
/** Envoi des employés à une badgeuse : par appel, essais au plus, attente d'une réponse avant un nouvel essai. */
export const EMPLOYES_PAR_APPEL_BADGEUSE = 5;
export const TENTATIVES_ENVOI_BADGEUSE = 3;
export const DELAI_REPONSE_ENVOI_BADGEUSE_MS = 60_000;
/** Enregistrement d'un doigt : la badgeuse vient chercher la demande dans ce délai, sinon elle est abandonnée. */
export const DELAI_ENROLEMENT_MS = 120_000;
/** Temps laissé à l'employé devant la badgeuse avant de passer à la demande suivante. */
export const DUREE_ENROLEMENT_MS = 120_000;
/** Attente de la fin d'une lecture demandée. */
export const DELAI_LECTURE_BADGEUSE_MS = 60_000;
/** Badges et empreintes relus d'eux-mêmes une fois par jour : la lecture occupe la badgeuse, les pointages passent avant. */
export const PERIODE_LECTURE_BADGEUSE_MS = 24 * 60 * 60_000;
/** Nouvelle adresse IP : la badgeuse doit rappeler avec elle dans ce délai. */
export const DELAI_CHANGEMENT_ADRESSE_MS = 5 * 60_000;
/** Employés envoyés à une badgeuse au plus. */
export const EMPLOYES_PAR_BADGEUSE_MAX = 3000;
/** Actualisation de la page pendant un envoi. */
export const ACTUALISATION_ENVOI_BADGEUSE_MS = 3_000;
/** Badgeuses inconnues notées au plus en attendant une autorisation. */
export const BADGEUSES_A_AUTORISER_MAX = 20;
/** Deux passages plus rapprochés d'une même personne ne comptent qu'une fois. */
export const DELAI_DOUBLE_PASSAGE_MS = 60_000;
/** Un passage plus ancien n'est pas enregistré (heure de la badgeuse déréglée). */
export const ANCIENNETE_PASSAGE_MAX_JOURS = 366;
/** Service de synchronisation des pointages : intervalle entre deux relevés (PS_TIME_INTERVALLE_SYNCHRO_SECONDES). */
export const INTERVALLE_SYNCHRO_POINTAGES_DEFAUT_S = 30;
export const INTERVALLE_SYNCHRO_POINTAGES_MIN_S = 5;
export const INTERVALLE_SYNCHRO_POINTAGES_MAX_S = 3600;
/** Base injoignable : le service n'attend pas plus pour une connexion, puis écrit le fichier quand même. */
export const DELAI_CONNEXION_BASE_SERVICE_S = 5;
/**
 * Attente maximale d'une connexion libre du pool : au-delà, la requête échoue (message d'erreur, la badgeuse
 * renvoie son passage) au lieu d'attendre sans fin si toutes les connexions sont prises.
 */
export const ATTENTE_CONNEXION_POOL_MS = 15_000;
/** Le service cherche les badgeuses sur le réseau au démarrage, puis à cet intervalle (nouvelle badgeuse, adresse changée). */
export const PERIODE_RECHERCHE_BADGEUSES_MS = 10 * 60_000;
/** Au-delà de cet écart, l'heure de la badgeuse est signalée comme à régler. */
export const ECART_HEURE_TOLERE_SECONDES = 60;
/** Sauvegarde (Administration > Sauvegarde) : fichier SQL signé, produit et relu par l'application. */
export const CHEMIN_SAUVEGARDE = "/administration/sauvegarde";
export const CHEMIN_EXPORT_SAUVEGARDE = "/administration/sauvegarde/export";
export const CHEMIN_IMPORT_SAUVEGARDE = "/administration/sauvegarde/import";
/** Format 2 : PostgreSQL. Un fichier au format 1 (ancienne base MySQL) est refusé. */
export const FORMAT_SAUVEGARDE = 2;
/** Jamais sauvegardées : sessions ouvertes et jetons temporaires (on pourrait s'en servir pour se connecter). */
export const TABLES_JAMAIS_SAUVEGARDEES = ["sessions", "verifications"] as const;
/** Comptes de connexion : sauvegardés seulement si la case « comptes » est cochée. */
export const TABLES_COMPTES = ["utilisateurs", "comptes", "autorisations_pages", "photos_utilisateurs", "remplacements"] as const;
export const TAILLE_MAX_IMPORT_OCTETS = 100 * 1024 * 1024;
export const MOT_CONFIRMATION_IMPORT = "IMPORTER";
export const LIGNES_PAR_LECTURE_SAUVEGARDE = 500;
/** Taille d'une instruction INSERT du fichier (lignes courtes, faciles à relire). */
export const TAILLE_MAX_INSTRUCTION_SAUVEGARDE = 1_000_000;
/** Valeurs par requête d'import (PostgreSQL en accepte 65 535 au plus). */
export const PARAMETRES_MAX_PAR_REQUETE = 60_000;
