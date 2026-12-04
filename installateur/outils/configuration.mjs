/**
 * Emplacements et réglages d'une installation Windows de PS Time (lus par serveur.mjs et base.mjs).
 * Les secrets sont dans %ProgramData%\PS Time\config\ps-time.env, lisible par les administrateurs
 * et par le compte du service seulement (droits posés par installer.ps1).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Dossier d'installation (Program Files\PS Time) : ce fichier est dans son sous-dossier « outils ». */
export const DOSSIER_APPLICATION = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Données de l'installation, gardées à la désinstallation (PS_TIME_DONNEES : autre dossier, pour les essais). */
export const DOSSIER_DONNEES = process.env.PS_TIME_DONNEES || join(process.env.ProgramData ?? "C:\\ProgramData", "PS Time");

export const FICHIER_CONFIGURATION = join(DOSSIER_DONNEES, "config", "ps-time.env");
export const DOSSIER_JOURNAUX = join(DOSSIER_DONNEES, "journaux");

/** Lit un fichier « CLE=valeur » (lignes vides et commentaires ignorés). */
export function lireConfiguration(fichier = FICHIER_CONFIGURATION) {
  const valeurs = {};
  for (const ligne of readFileSync(fichier, "utf8").split(/\r?\n/)) {
    const correspondance = /^\s*([A-Z0-9_]+)\s*=(.*)$/.exec(ligne);
    if (correspondance) valeurs[correspondance[1]] = correspondance[2].trim();
  }
  return valeurs;
}

/** Nombre entier lu dans la configuration, ou la valeur par défaut. */
export function lireEntier(configuration, cle, parDefaut) {
  const valeur = Number.parseInt(configuration[cle] ?? "", 10);
  return Number.isInteger(valeur) && valeur > 0 ? valeur : parDefaut;
}
