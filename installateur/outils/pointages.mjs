/**
 * Service de synchronisation et de sauvegarde des pointages, lancé au démarrage du PC par la tâche
 * planifiée « PS Time Pointages » (compte LOCAL SERVICE, voir installer.ps1), séparément du site :
 * il continue de relire les badgeuses et d'écrire les fichiers si le site ou la base s'arrête.
 *
 *   node outils\pointages.mjs
 *
 * Lance outils\service-pointages.mjs (construit depuis scripts/service-pointages.mts) et le relance
 * s'il s'arrête. Journal : %ProgramData%\PS Time\journaux\pointages.log (sans donnée personnelle).
 */
import { join } from "node:path";
import { DOSSIER_APPLICATION, DOSSIER_DONNEES, lireConfiguration } from "./configuration.mjs";
import { lancerEnBoucle, ouvrirJournal } from "./processus.mjs";

const journal = ouvrirJournal("pointages");
const configuration = lireConfiguration();

const arreterService = lancerEnBoucle({
  script: join(DOSSIER_APPLICATION, "outils", "service-pointages.mjs"),
  cwd: DOSSIER_DONNEES,
  env: {
    ...process.env,
    PS_TIME_DOSSIER_POINTAGES: join(DOSSIER_DONNEES, "pointages"),
    PS_TIME_DOSSIER_ETAT_POINTAGES: join(DOSSIER_DONNEES, "service-pointages"),
    ...configuration,
    NODE_ENV: "production",
  },
  journal,
});
journal.noter("service des pointages lancé");

function arreter() {
  arreterService();
  process.exit(0);
}
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);
