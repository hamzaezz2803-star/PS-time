import "server-only";

import { chiffrer, dechiffrer } from "@/lib/metier/badgeuses/chiffrement";

/** Secret de l'installation : celui de Better Auth, propre à chaque client. */
function secretInstallation(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("BETTER_AUTH_SECRET manquant ou trop court.");
  return secret;
}

export const chiffrerMotDePasseAppareil = (motDePasse: string): string => chiffrer(motDePasse, secretInstallation());

/** Null si le mot de passe a été chiffré par une autre installation (import d'une sauvegarde). */
export const dechiffrerMotDePasseAppareil = (chiffre: string): string | null => dechiffrer(chiffre, secretInstallation());
