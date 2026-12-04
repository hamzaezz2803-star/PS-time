/**
 * Serveur de PS Time installé sur Windows, lancé au démarrage du PC par la tâche planifiée « PS Time »
 * (compte LOCAL SERVICE, voir installer.ps1).
 *
 *   node outils\serveur.mjs
 *
 * Lance le serveur Next.js (app\server.js) sur 127.0.0.1, le relance s'il s'arrête, et ouvre
 * les entrées HTTPS et HTTP (mandataire.mjs). Journal : %ProgramData%\PS Time\journaux\serveur.log.
 */
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_APPLICATION, DOSSIER_JOURNAUX, lireConfiguration, lireEntier } from "./configuration.mjs";
import { demarrerEntrees } from "./mandataire.mjs";

const PORT_INTERNE_PAR_DEFAUT = 3100;
const PORT_HTTPS_PAR_DEFAUT = 443;
const PORT_HTTP_PAR_DEFAUT = 80;
const TAILLE_MAX_JOURNAL_OCTETS = 10 * 1024 * 1024;
const ATTENTE_RELANCE_MIN_MS = 2_000;
const ATTENTE_RELANCE_MAX_MS = 60_000;
/** Un serveur resté debout plus longtemps que ceci repart avec la plus petite attente. */
const DUREE_STABLE_MS = 5 * 60_000;

mkdirSync(DOSSIER_JOURNAUX, { recursive: true });
const fichierJournal = join(DOSSIER_JOURNAUX, "serveur.log");
try {
  // Un seul ancien journal est gardé (serveur.log.1).
  if (statSync(fichierJournal).size > TAILLE_MAX_JOURNAL_OCTETS) renameSync(fichierJournal, `${fichierJournal}.1`);
} catch {
  // Pas encore de journal.
}
const journal = createWriteStream(fichierJournal, { flags: "a" });
const noter = (message) => journal.write(`${new Date().toISOString()} [ps-time] ${message}\n`);

const configuration = lireConfiguration();
const portInterne = lireEntier(configuration, "PS_TIME_PORT_INTERNE", PORT_INTERNE_PAR_DEFAUT);

let attenteRelance = ATTENTE_RELANCE_MIN_MS;
let serveurNext = null;
let arretDemande = false;

function lancerNext() {
  const debut = Date.now();
  serveurNext = spawn(process.execPath, [join(DOSSIER_APPLICATION, "app", "server.js")], {
    cwd: join(DOSSIER_APPLICATION, "app"),
    env: { ...process.env, ...configuration, NODE_ENV: "production", PORT: String(portInterne), HOSTNAME: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  serveurNext.stdout.pipe(journal, { end: false });
  serveurNext.stderr.pipe(journal, { end: false });
  serveurNext.on("exit", (code) => {
    if (arretDemande) return;
    if (Date.now() - debut > DUREE_STABLE_MS) attenteRelance = ATTENTE_RELANCE_MIN_MS;
    noter(`serveur arrêté (code ${code}), relance dans ${attenteRelance / 1000} s`);
    setTimeout(lancerNext, attenteRelance);
    attenteRelance = Math.min(attenteRelance * 2, ATTENTE_RELANCE_MAX_MS);
  });
}

function arreter() {
  arretDemande = true;
  serveurNext?.kill();
  process.exit(0);
}
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);

lancerNext();
try {
  const portHttps = lireEntier(configuration, "PS_TIME_PORT_HTTPS", PORT_HTTPS_PAR_DEFAUT);
  const portHttp = lireEntier(configuration, "PS_TIME_PORT_HTTP", PORT_HTTP_PAR_DEFAUT);
  await demarrerEntrees({
    portInterne,
    portHttps,
    portHttp,
    certificatPfx: configuration.PS_TIME_CERTIFICAT,
    motDePasseCertificat: configuration.PS_TIME_CERTIFICAT_MOT_DE_PASSE,
    certificatPublic: configuration.PS_TIME_CERTIFICAT_PUBLIC,
  });
  noter(`prêt : HTTPS ${portHttps}, HTTP ${portHttp} (badgeuses)`);
} catch (erreur) {
  // Port occupé ou certificat illisible : la tâche planifiée relancera le serveur.
  noter(`échec de l'ouverture des ports : ${erreur instanceof Error ? erreur.message : erreur}`);
  arretDemande = true;
  serveurNext?.kill();
  process.exit(1);
}
