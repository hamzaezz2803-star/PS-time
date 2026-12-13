import type { NextConfig } from "next";
import { adressesReseauLocal } from "./src/lib/reseau-developpement";

/**
 * Test depuis un téléphone du réseau local (npm run dev:telephone) : l'adresse du PC est
 * détectée à chaque démarrage, plus celles de BETTER_AUTH_TRUSTED_ORIGINS (tunnel, autre nom).
 * Ne concerne que le serveur de développement.
 */
const originesDeDeveloppement = [
  ...adressesReseauLocal(),
  ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origine) => URL.parse(origine.trim())?.hostname)
    .filter((nom): nom is string => Boolean(nom)),
];

const nextConfig: NextConfig = {
  // Installateur Windows (installateur/construire.ps1) : dossier autonome, sans npm install chez le client.
  output: process.env.PS_TIME_PAQUET === "1" ? "standalone" : undefined,
  cacheComponents: true,
  // Bouton « N » des outils de Next.js masqué (développement seulement) : les erreurs restent affichées.
  devIndicators: false,
  allowedDevOrigins: originesDeDeveloppement,
  // Pas encore de page d'accueil : la racine mène à la connexion (307, non mis en cache).
  redirects: async () => [
    { source: "/", destination: "/connexion", permanent: false },
    // Ancienne page Départements (favoris, anciennes notifications) : remplacée par la structure.
    { source: "/personnel/departements", destination: "/administration/niveaux", permanent: false },
  ],
  partialPrefetching: true,
  experimental: {
    // Pièces justificatives des droits aux congés : 5 fichiers de 2 Mo au plus par envoi (vérifié par l'action).
    serverActions: { bodySizeLimit: "12mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
