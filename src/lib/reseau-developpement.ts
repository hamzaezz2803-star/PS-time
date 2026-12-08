/**
 * Adresses du PC sur le réseau local (Wi-Fi, câble), relues à chaque appel. Le navigateur (PC ou
 * téléphone) qui ouvre https://<adresse>:<port> est ainsi accepté sans rien saisir, même quand le PC
 * change de réseau ou que la box lui donne une autre adresse :
 * - en développement (`npm run dev:telephone`) ;
 * - dans PS Time installé sur Windows (PS_TIME_PORT_HTTPS posé par l'installateur), dont le certificat
 *   HTTPS suit aussi l'adresse du PC (installateur/outils/adresse.ps1).
 * Sans "server-only" : ce fichier est aussi lu par next.config.ts (Node, hors application).
 */
import { hostname, networkInterfaces } from "node:os";

const PORT_PAR_DEFAUT = "3000";
const PORT_HTTPS_STANDARD = 443;

/** Adresses IPv4 du PC sur ses réseaux (ex. 192.168.0.197), hors adresse interne 127.0.0.1. */
export function adressesReseauLocal(): string[] {
  return Object.values(networkInterfaces())
    .flatMap((interfaces) => interfaces ?? [])
    .filter((carte) => carte.family === "IPv4" && !carte.internal)
    .map((carte) => carte.address);
}

/** Adresses que le navigateur du téléphone (et du PC) utilise avec `npm run dev:telephone`. */
export function originesDeveloppement(): string[] {
  if (process.env.NODE_ENV !== "development") return [];
  const port = process.env.PORT ?? PORT_PAR_DEFAUT;
  return ["localhost", ...adressesReseauLocal()].map((hote) => `https://${hote}:${port}`);
}

/** PS Time installé : adresses actuelles du PC et son nom, sur le port HTTPS de l'installation. */
export function originesInstallation(): string[] {
  const port = Number(process.env.PS_TIME_PORT_HTTPS);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) return [];
  const suffixe = port === PORT_HTTPS_STANDARD ? "" : `:${port}`;
  const nom = hostname().toLowerCase();
  return ["localhost", nom, `${nom}.local`, ...adressesReseauLocal()].map((hote) => `https://${hote}${suffixe}`);
}
