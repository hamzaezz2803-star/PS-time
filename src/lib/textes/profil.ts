/** Textes de la page Mon profil (informations du compte connecté). */
export const TEXTES_PROFIL = {
  titrePage: "Mon profil",
  chargement: "Chargement du profil...",
  echecChargement: "Impossible de charger votre profil. Réessayez dans un instant.",
  sections: {
    photo: "Photo",
    informations: "Informations personnelles",
    compte: "Compte",
  },
  champs: {
    nom: "Nom complet",
    email: "E-mail",
    telephone: "Téléphone",
    identifiant: "Identifiant",
    role: "Rôle",
  },
  roles: {
    superAdmin: "Super administrateur",
    administrateur: "Administrateur",
  },
  changerMotDePasse: "Changer le mot de passe",
  enregistrer: "Enregistrer",
  enregistrementEnCours: "Enregistrement...",
  enregistre: "Profil enregistré.",
  echec: "Le profil n'a pas pu être enregistré. Réessayez dans un instant.",
  erreurs: {
    nomVide: "Saisissez votre nom.",
    nomTropLong: "Ce nom est trop long.",
    emailInvalide: "Saisissez une adresse e-mail valide.",
    emailDejaPris: "Cette adresse e-mail est déjà utilisée par un autre compte.",
    telephoneInvalide: "Numéro de téléphone non reconnu.",
  },
} as const;
