/**
 * Base PostgreSQL d'une installation Windows (appelé par installer.ps1, jamais par l'application).
 *
 *   node outils\base.mjs initialiser < parametres.json   comptes, base, droits, migrations
 *   node outils\base.mjs migrer                          migrations (mise à jour), avec ps-time.env
 *   node outils\base.mjs sauvegarder <fichier.dump>      copie complète (pg_dump) avant une mise à jour
 *
 * Mêmes rôles que base-de-donnees/postgres/00-roles-et-base.sql : ps_time_proprietaire possède les
 * tables et sert aux migrations, ps_time_app lit et écrit les lignes. Aucun mot de passe n'est affiché.
 * Empaqueté avec pg et le migrateur de Drizzle par installateur/construire.ps1 (outils\base.mjs).
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { DOSSIER_APPLICATION, lireConfiguration } from "./configuration.mjs";

const ROLE_APPLICATION = "ps_time_app";
const ROLE_PROPRIETAIRE = "ps_time_proprietaire";
const DOSSIER_MIGRATIONS = join(DOSSIER_APPLICATION, "migrations");

function quitter(message) {
  console.error(message);
  process.exit(1);
}

/** Même adresse, autre compte ou autre base. */
function adresseAvec(url, { utilisateur, motDePasse, base }) {
  const adresse = new URL(url);
  if (utilisateur) adresse.username = encodeURIComponent(utilisateur);
  if (motDePasse !== undefined) adresse.password = encodeURIComponent(motDePasse);
  if (base) adresse.pathname = `/${encodeURIComponent(base)}`;
  return adresse.toString();
}

async function executer(url, requetes) {
  const client = new pg.Client({ connectionString: url, options: "-c timezone=UTC" });
  await client.connect();
  try {
    for (const requete of requetes) await client.query(requete);
  } finally {
    await client.end();
  }
}

async function migrer(urlProprietaire) {
  const pool = new pg.Pool({ connectionString: urlProprietaire, options: "-c timezone=UTC", max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: DOSSIER_MIGRATIONS });
    // Partie C : la page Sauvegarde lit la version de la base.
    await pool.query(`GRANT USAGE ON SCHEMA drizzle TO ${ROLE_APPLICATION}`);
    await pool.query(`GRANT SELECT ON drizzle.__drizzle_migrations TO ${ROLE_APPLICATION}`);
  } finally {
    await pool.end();
  }
  console.log("Migrations appliquées.");
}

async function initialiser() {
  const parametres = JSON.parse(readFileSync(0, "utf8"));
  const { urlAdministrateur, motDePasseApplication, motDePasseProprietaire, base } = parametres;
  if (!urlAdministrateur || !motDePasseApplication || !motDePasseProprietaire || !/^[a-z_][a-z0-9_]{0,62}$/.test(base ?? "") || ["postgres", "template0", "template1"].includes(base)) {
    quitter("Paramètres d'installation incomplets.");
  }

  const client = new pg.Client({ connectionString: urlAdministrateur });
  await client.connect();
  try {
    // Jamais toucher à une installation existante (ses mots de passe changeraient sous elle).
    const { rows: existants } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1 UNION ALL SELECT 1 FROM pg_roles WHERE rolname IN ($2, $3)",
      [base, ROLE_PROPRIETAIRE, ROLE_APPLICATION],
    );
    if (existants.length > 0) {
      quitter(`Ce serveur PostgreSQL a déjà une base « ${base} » ou les comptes PS Time : rien n'a été modifié.`);
    }
    for (const [role, motDePasse] of [[ROLE_PROPRIETAIRE, motDePasseProprietaire], [ROLE_APPLICATION, motDePasseApplication]]) {
      await client.query(`CREATE ROLE ${role} LOGIN PASSWORD ${client.escapeLiteral(motDePasse)}`);
    }
    await client.query(`CREATE DATABASE ${base} OWNER ${ROLE_PROPRIETAIRE} ENCODING 'UTF8' TEMPLATE template0`);
    await client.query(`REVOKE ALL ON DATABASE ${base} FROM PUBLIC`);
    await client.query(`GRANT CONNECT ON DATABASE ${base} TO ${ROLE_APPLICATION}`);
  } finally {
    await client.end();
  }

  // Partie B, toujours en administrateur, dans la nouvelle base.
  await executer(adresseAvec(urlAdministrateur, { base }), [
    "REVOKE ALL ON SCHEMA public FROM PUBLIC",
    `ALTER SCHEMA public OWNER TO ${ROLE_PROPRIETAIRE}`,
    `GRANT USAGE ON SCHEMA public TO ${ROLE_APPLICATION}`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${ROLE_PROPRIETAIRE} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${ROLE_APPLICATION}`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${ROLE_PROPRIETAIRE} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${ROLE_APPLICATION}`,
  ]);
  console.log(`Base « ${base} » et comptes créés.`);

  await migrer(adresseAvec(urlAdministrateur, { utilisateur: ROLE_PROPRIETAIRE, motDePasse: motDePasseProprietaire, base }));
}

/** pg_dump au format personnalisé (restaurable avec pg_restore), mot de passe passé par l'environnement. */
function sauvegarder(fichier) {
  if (!fichier) quitter("Fichier de sauvegarde manquant.");
  const adresse = new URL(lireConfiguration().DATABASE_URL_MIGRATIONS);
  const resultat = spawnSync(
    join(DOSSIER_APPLICATION, "pgsql", "bin", "pg_dump.exe"),
    ["--format=custom", `--file=${fichier}`, `--host=${adresse.hostname}`, `--port=${adresse.port || "5432"}`,
      `--username=${decodeURIComponent(adresse.username)}`, `--dbname=${decodeURIComponent(adresse.pathname.slice(1))}`],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        PGPASSWORD: decodeURIComponent(adresse.password),
        PGSSLMODE: adresse.searchParams.get("sslmode") ?? "prefer",
      },
    },
  );
  if (resultat.status !== 0) quitter("Échec de la sauvegarde de la base.");
  console.log("Base sauvegardée.");
}

/** Cause compréhensible par l'installateur (une connexion refusée a un message vide : AggregateError). */
function messageErreur(erreur) {
  const premiere = erreur instanceof AggregateError && erreur.errors.length > 0 ? erreur.errors[0] : erreur;
  const code = premiere?.code;
  const texte = premiere instanceof Error ? premiere.message : String(premiere);
  if (code === "ECONNREFUSED") return "aucun serveur PostgreSQL ne répond à cette adresse et ce port (serveur arrêté ou mauvais port).";
  if (code === "ENOTFOUND") return "adresse du serveur PostgreSQL introuvable.";
  if (code === "ETIMEDOUT") return "le serveur PostgreSQL ne répond pas (pare-feu ou mauvaise adresse).";
  if (code === "28P01") return "compte administrateur ou mot de passe refusé par PostgreSQL.";
  if (/does not support SSL/i.test(texte)) return "ce serveur PostgreSQL n'accepte pas SSL : décocher « Connexion chiffrée (SSL) ».";
  return texte || "erreur inconnue.";
}

const [commande, argument] = process.argv.slice(2);
try {
  if (commande === "initialiser") await initialiser();
  else if (commande === "migrer") await migrer(lireConfiguration().DATABASE_URL_MIGRATIONS);
  else if (commande === "sauvegarder") sauvegarder(argument);
  else quitter("Commande inconnue : initialiser, migrer ou sauvegarder.");
} catch (erreur) {
  // Message lisible seulement (jamais l'adresse complète, qui contient un mot de passe).
  quitter(`Échec : ${messageErreur(erreur)}`);
}
