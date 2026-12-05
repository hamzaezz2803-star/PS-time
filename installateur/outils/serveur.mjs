/**
 * Serveur de PS Time installé sur Windows, lancé au démarrage du PC par la tâche planifiée « PS Time »
 * (compte LOCAL SERVICE, voir installer.ps1).
 *
 *   node outils\serveur.mjs
 *
 * Lance le serveur Next.js (app\server.js) sur 127.0.0.1, le relance s'il s'arrête, et ouvre
 * les entrées HTTPS et HTTP (mandataire.mjs). Journal : %ProgramData%\PS Time\journaux\serveur.log.
 */
import { join } from "node:path";
import { DOSSIER_APPLICATION, lireConfiguration, lireEntier } from "./configuration.mjs";
import { demarrerEntrees } from "./mandataire.mjs";
import { lancerEnBoucle, ouvrirJournal } from "./processus.mjs";

const PORT_INTERNE_PAR_DEFAUT = 3100;
const PORT_HTTPS_PAR_DEFAUT = 443;
const PORT_HTTP_PAR_DEFAUT = 80;

const journal = ouvrirJournal("serveur");
const configuration = lireConfiguration();
const portInterne = lireEntier(configuration, "PS_TIME_PORT_INTERNE", PORT_INTERNE_PAR_DEFAUT);

const arreterNext = lancerEnBoucle({
  script: join(DOSSIER_APPLICATION, "app", "server.js"),
  cwd: join(DOSSIER_APPLICATION, "app"),
  env: { ...process.env, ...configuration, NODE_ENV: "production", PORT: String(portInterne), HOSTNAME: "127.0.0.1" },
  journal,
});

function arreter() {
  arreterNext();
  process.exit(0);
}
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);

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
  journal.noter(`prêt : HTTPS ${portHttps}, HTTP ${portHttp} (badgeuses)`);
} catch (erreur) {
  // Port occupé ou certificat illisible : la tâche planifiée relancera le serveur.
  journal.noter(`échec de l'ouverture des ports : ${erreur instanceof Error ? erreur.message : erreur}`);
  arreterNext();
  process.exit(1);
}
