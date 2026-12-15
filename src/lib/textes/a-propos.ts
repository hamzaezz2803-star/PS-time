/** Textes de la page À propos (menu du compte). */
export const TEXTES_A_PROPOS = {
  titrePage: "À propos",
  chargement: "Chargement...",
  version: (version: string) => `Version ${version}`,
  entreprise: "Entreprise",
  fonctions: "Fonctions",
  listeFonctions: {
    pointage: "Pointage sur badgeuse et à distance",
    planning: "Planning et horaires",
    conges: "Congés et demandes signées",
    compteurs: "Compteurs d'heures",
    etats: "États Excel et PDF",
  },
  telephone: {
    titre: "PS Time sur le téléphone",
    reseau: "Même Wi-Fi que PS Time",
    adresse: "Adresse du serveur",
    certificat: "Installer le certificat",
    premiereFois: "La première fois",
    ouvrir: "Ouvrir PS Time",
    altQr: (adresse: string) => `QR code vers ${adresse}`,
    indisponible: "Aucune adresse HTTPS joignable par un téléphone.",
  },
} as const;
