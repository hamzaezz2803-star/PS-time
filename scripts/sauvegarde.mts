/**
 * Sauvegarde en ligne de commande, sur le serveur (accès réservé à qui administre la machine).
 *
 *   npm run sauvegarde:exporter -- [--sans-comptes] [--fichier chemin.sql]
 *   npm run sauvegarde:importer -- --fichier chemin.sql --confirmer IMPORTER [--autre-installation | --externe]
 *
 * Import : une sauvegarde PS Time signée est relue et vérifiée comme dans la page ;
 * --autre-installation accepte l'export d'une autre installation (signature non vérifiée, même version).
 * --externe exécute tel quel un fichier SQL d'une autre origine (pg_dump en texte, DBeaver) :
 * à n'utiliser qu'avec un fichier de confiance. Dans les deux cas, la base actuelle est
 * d'abord sauvegardée dans le dossier « sauvegardes ».
 */
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import pg from "pg";
import { MOT_CONFIRMATION_IMPORT } from "../src/lib/constantes.ts";
import { ecrireSauvegardeSurDisque, lireSecretSauvegarde } from "../src/lib/donnees/sauvegarde-export.ts";
import { importerSauvegarde } from "../src/lib/donnees/sauvegarde-import.ts";

const USAGE = [
  "npm run sauvegarde:exporter -- [--sans-comptes] [--fichier chemin.sql]",
  `npm run sauvegarde:importer -- --fichier chemin.sql --confirmer ${MOT_CONFIRMATION_IMPORT} [--autre-installation | --externe]`,
].join("\n  ");

function quitter(message: string): never {
  console.error(message);
  process.exit(1);
}

// Session en UTC, comme l'application (src/lib/donnees/base.ts).
const creerPool = (url: string) => new pg.Pool({ connectionString: url, options: "-c timezone=UTC", max: 2 });

async function exporter(pool: pg.Pool, secret: string, avecComptes: boolean, fichier?: string) {
  const chemin = await ecrireSauvegardeSurDisque(pool, secret, "ps-time-sauvegarde", avecComptes, fichier);
  console.info(`Sauvegarde écrite : ${chemin}`);
}

async function importerExterne(url: string, texte: string) {
  // Fichier non signé : exécuté tel quel (plusieurs instructions), dans les transactions qu'il prévoit lui-même.
  const pool = creerPool(url);
  try {
    await pool.query(texte);
  } finally {
    await pool.end();
  }
}

async function importer(pool: pg.Pool, url: string, secret: string, fichier: string, externe: boolean, autreInstallation: boolean) {
  const texte = await readFile(fichier, "utf8");
  if (externe) {
    console.info(`Base actuelle sauvegardée : ${await ecrireSauvegardeSurDisque(pool, secret, "avant-import")}`);
    await importerExterne(url, texte);
    console.info("Fichier externe exécuté. Si des comptes ont changé, faites reconnecter les utilisateurs.");
    return;
  }
  const resultat = await importerSauvegarde(pool, secret, texte, autreInstallation);
  if (!resultat.ok) quitter(`Import refusé (${resultat.erreur}). Rien n'a été changé.`);
  console.info(`Import terminé : ${resultat.lignes} lignes dans ${resultat.tables} tables. Ancienne base : ${resultat.sauvegardeAvant}`);
}

async function lancer() {
  nextEnv.loadEnvConfig(process.cwd());
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { fichier: { type: "string" }, "sans-comptes": { type: "boolean" }, confirmer: { type: "string" }, externe: { type: "boolean" }, "autre-installation": { type: "boolean" } },
  });
  const commande = positionals[0];
  const url = process.env.DATABASE_URL;
  if (!url) quitter("DATABASE_URL manquante : la renseigner dans .env.local.");
  if (commande === "importer" && (!values.fichier || values.confirmer !== MOT_CONFIRMATION_IMPORT)) quitter(`Usage :\n  ${USAGE}`);
  if (commande !== "importer" && commande !== "exporter") quitter(`Usage :\n  ${USAGE}`);

  const secret = lireSecretSauvegarde();
  const pool = creerPool(url);
  try {
    if (commande === "exporter") await exporter(pool, secret, !values["sans-comptes"], values.fichier);
    else await importer(pool, url, secret, values.fichier ?? "", values.externe ?? false, values["autre-installation"] ?? false);
  } finally {
    await pool.end();
  }
}

lancer().catch((erreur: unknown) => {
  // Message seulement : jamais de requête SQL ni de donnée dans la sortie.
  quitter(`Échec : ${erreur instanceof Error ? erreur.message.slice(0, 300) : "erreur inconnue"}`);
});
