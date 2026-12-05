/**
 * Service de synchronisation et de sauvegarde des pointages des badgeuses, indépendant du site web.
 *
 *   npm run pointages:service          (développement : lit .env.local)
 *
 * Installé sur Windows, il est lancé au démarrage du PC par la tâche planifiée « PS Time Pointages »
 * (installateur/outils/pointages.mjs, qui le relance s'il s'arrête). Toutes les
 * PS_TIME_INTERVALLE_SYNCHRO_SECONDES secondes (30 par défaut), il relit chaque badgeuse autorisée,
 * enregistre les nouveaux passages en base et les ajoute au fichier texte du jour dans
 * PS_TIME_DOSSIER_POINTAGES. Son état (curseurs, copie locale des employés) est dans
 * PS_TIME_DOSSIER_ETAT_POINTAGES.
 */
import { join } from "node:path";
import { setTimeout as attendre } from "node:timers/promises";
import {
  DELAI_CONNEXION_BASE_SERVICE_S,
  INTERVALLE_SYNCHRO_POINTAGES_DEFAUT_S,
  INTERVALLE_SYNCHRO_POINTAGES_MAX_S,
  INTERVALLE_SYNCHRO_POINTAGES_MIN_S,
} from "../src/lib/constantes.ts";
import { intervalleSynchro } from "../src/lib/metier/badgeuses/fichier-pointages.ts";
import { ouvrirService, typeErreur } from "../src/lib/donnees/synchronisation-pointages.ts";

// Base injoignable : abandon de la connexion après ce délai, le fichier est écrit quand même (lu par pg).
process.env.PGCONNECT_TIMEOUT ??= String(DELAI_CONNEXION_BASE_SERVICE_S);

const intervalleMs =
  intervalleSynchro(process.env.PS_TIME_INTERVALLE_SYNCHRO_SECONDES, INTERVALLE_SYNCHRO_POINTAGES_DEFAUT_S, INTERVALLE_SYNCHRO_POINTAGES_MIN_S, INTERVALLE_SYNCHRO_POINTAGES_MAX_S) * 1000;
const reglages = {
  dossierPointages: process.env.PS_TIME_DOSSIER_POINTAGES || join(process.cwd(), "sauvegardes", "pointages"),
  dossierEtat: process.env.PS_TIME_DOSSIER_ETAT_POINTAGES || join(process.cwd(), "sauvegardes", "service-pointages"),
};

let arretDemande = false;
const arreter = () => {
  arretDemande = true;
};
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);

const service = await ouvrirService(reglages);
console.info("Service des pointages démarré", { intervalleSecondes: intervalleMs / 1000 });
while (!arretDemande) {
  const debut = Date.now();
  // Un cycle qui échoue (disque plein, dossier interdit) est journalisé et repris au suivant.
  await service.cycle().catch((erreur: unknown) => console.error("Échec d'un cycle de synchronisation", { type: typeErreur(erreur) }));
  await attendre(Math.max(0, intervalleMs - (Date.now() - debut)));
}
process.exit(0);
