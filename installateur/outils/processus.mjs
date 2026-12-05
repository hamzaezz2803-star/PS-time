/**
 * Programmes de PS Time lancés par les tâches planifiées (serveur.mjs, pointages.mjs) : journal dans
 * %ProgramData%\PS Time\journaux et relance automatique d'un programme qui s'arrête.
 */
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_JOURNAUX } from "./configuration.mjs";

const TAILLE_MAX_JOURNAL_OCTETS = 10 * 1024 * 1024;
const ATTENTE_RELANCE_MIN_MS = 2_000;
const ATTENTE_RELANCE_MAX_MS = 60_000;
/** Un programme resté debout plus longtemps que ceci repart avec la plus petite attente. */
const DUREE_STABLE_MS = 5 * 60_000;

/** Journal « <nom>.log » (un seul ancien journal gardé : <nom>.log.1) et sa fonction d'écriture. */
export function ouvrirJournal(nom) {
  mkdirSync(DOSSIER_JOURNAUX, { recursive: true });
  const fichier = join(DOSSIER_JOURNAUX, `${nom}.log`);
  try {
    if (statSync(fichier).size > TAILLE_MAX_JOURNAL_OCTETS) renameSync(fichier, `${fichier}.1`);
  } catch {
    // Pas encore de journal.
  }
  const flux = createWriteStream(fichier, { flags: "a" });
  return { flux, noter: (message) => flux.write(`${new Date().toISOString()} [ps-time] ${message}\n`) };
}

/**
 * Lance node <script> et le relance s'il s'arrête, avec une attente qui double (2 s à 1 min).
 * Renvoie la fonction d'arrêt.
 */
export function lancerEnBoucle({ script, cwd, env, args = [], journal }) {
  let attenteRelance = ATTENTE_RELANCE_MIN_MS;
  let enfant = null;
  let arretDemande = false;

  function lancer() {
    const debut = Date.now();
    enfant = spawn(process.execPath, [...args, script], { cwd, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    enfant.stdout.pipe(journal.flux, { end: false });
    enfant.stderr.pipe(journal.flux, { end: false });
    enfant.on("exit", (code) => {
      if (arretDemande) return;
      if (Date.now() - debut > DUREE_STABLE_MS) attenteRelance = ATTENTE_RELANCE_MIN_MS;
      journal.noter(`programme arrêté (code ${code}), relance dans ${attenteRelance / 1000} s`);
      setTimeout(lancer, attenteRelance);
      attenteRelance = Math.min(attenteRelance * 2, ATTENTE_RELANCE_MAX_MS);
    });
  }

  lancer();
  return () => {
    arretDemande = true;
    enfant?.kill();
  };
}
