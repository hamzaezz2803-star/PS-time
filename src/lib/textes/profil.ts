/** Textes de la page Mon profil (informations du compte connecté). */
export const TEXTES_PROFIL = {
  titrePage: "Mon profil",
  chargement: "Chargement du profil...",
  echecChargement: "Impossible de charger votre profil. Réessayez dans un instant.",
  sections: {
    photo: "Photo",
    identite: "Identité",
    coordonnees: "Coordonnées",
  },
  champs: {
    photo: "Photo de profil",
    nom: "Nom complet",
    email: "E-mail",
    telephone: "Téléphone",
  },
  photo: {
    choisir: "Ajouter une photo",
    changer: "Changer la photo",
    retirer: "Retirer",
    annulerRetrait: "Garder la photo",
  },
  roles: {
    superAdmin: "Super administrateur",
    administrateur: "Administrateur",
  },
  changerMotDePasse: "Changer le mot de passe",
  enregistrer: "Enregistrer les modifications",
  enregistrementEnCours: "Enregistrement...",
  enregistre: "Modifications enregistrées.",
  echec: "Le profil n'a pas pu être enregistré. Réessayez dans un instant.",
  erreurs: {
    nomVide: "Saisissez votre nom.",
    nomTropLong: "Ce nom est trop long.",
    emailInvalide: "Saisissez une adresse e-mail valide.",
    emailDejaPris: "Cette adresse e-mail est déjà utilisée par un autre compte.",
    telephoneInvalide: "Numéro de téléphone non reconnu.",
  },
} as const;
