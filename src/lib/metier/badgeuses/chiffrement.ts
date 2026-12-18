/**
 * Chiffrement des mots de passe des badgeuses (compte de l'appareil, Hikvision) : AES-256-GCM,
 * clé tirée du secret de l'installation par HKDF. Le mot de passe doit être relu pour parler à
 * l'appareil : il est chiffré, jamais haché. Fonctions pures, testées dans chiffrement.test.ts.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const ALGORITHME = "aes-256-gcm";
const TAILLE_NONCE = 12;
const TAILLE_ETIQUETTE = 16;

const cle = (secret: string): Buffer => Buffer.from(hkdfSync("sha256", secret, "ps-time", "badgeuses-identifiants", 32));

/** Texte chiffré en base64 : nonce, chiffré, étiquette d'authenticité. */
export function chiffrer(texte: string, secret: string): string {
  const nonce = randomBytes(TAILLE_NONCE);
  const chiffreur = createCipheriv(ALGORITHME, cle(secret), nonce);
  const chiffre = Buffer.concat([chiffreur.update(texte, "utf8"), chiffreur.final()]);
  return Buffer.concat([nonce, chiffre, chiffreur.getAuthTag()]).toString("base64");
}

/** Texte d'origine ; null si le secret n'est pas le même ou si le texte est abîmé. */
export function dechiffrer(chiffre: string, secret: string): string | null {
  const octets = Buffer.from(chiffre, "base64");
  if (octets.length <= TAILLE_NONCE + TAILLE_ETIQUETTE) return null;
  try {
    const dechiffreur = createDecipheriv(ALGORITHME, cle(secret), octets.subarray(0, TAILLE_NONCE));
    dechiffreur.setAuthTag(octets.subarray(octets.length - TAILLE_ETIQUETTE));
    return Buffer.concat([dechiffreur.update(octets.subarray(TAILLE_NONCE, octets.length - TAILLE_ETIQUETTE)), dechiffreur.final()]).toString("utf8");
  } catch {
    return null;
  }
}
