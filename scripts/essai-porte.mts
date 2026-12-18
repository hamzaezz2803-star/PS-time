/**
 * Essai JETABLE du droit de porte (spécification du 18/12/2026, étape 0). À supprimer après l'essai.
 *
 *   npm run essai:porte                                    liste les badgeuses (code, n° de série)
 *   npm run essai:porte -- <badgeuse> surveiller           affiche chaque nouvel événement brut
 *   npm run essai:porte -- <badgeuse> droit <n°>           montre le droit de porte d'une personne
 *   npm run essai:porte -- <badgeuse> sans-porte <n°>      Hikvision : retire le droit de porte
 *   npm run essai:porte -- <badgeuse> avec-porte <n°>      Hikvision : rend le droit de porte
 *
 * <badgeuse> : code ou n° de série. <n°> : numéro de la personne sur l'appareil.
 * Rien n'est écrit en base. Sur une ZKTeco, le script ne fait que lire.
 */
import { setTimeout as attendre } from "node:timers/promises";
import { obtenirBase } from "../src/lib/donnees/base.ts";
import { dechiffrerMotDePasseAppareil } from "../src/lib/donnees/badgeuses-identifiants-appareil.ts";
import { badgeuses } from "../src/lib/donnees/schema.ts";
import { changerPorteHikvision, droitF22, ficheHikvision, lecteurF22, lecteurHikvision, type Lecteur } from "./essai-porte-appareils.mts";

const INTERVALLE_MS = 5000;
const [cible, action, numero] = process.argv.slice(2);

async function surveiller(lire: Lecteur): Promise<never> {
  const vus = new Set((await lire()).map(({ cle }) => cle));
  console.log(`${vus.size} événements déjà en mémoire, ignorés. Pointez maintenant (Ctrl+C pour arrêter).\n`);
  console.log(["n°", "heure", "CODE", "personne", "vérification"].join(" | "));
  for (;;) {
    await attendre(INTERVALLE_MS);
    try {
      for (const e of await lire()) {
        if (vus.has(e.cle)) continue;
        vus.add(e.cle);
        console.log([e.cle, e.heure, e.code, e.numero || "(aucun numéro)", e.verification || "-"].join(" | "));
      }
    } catch (erreur) {
      // Un nouvel essai avec un mauvais mot de passe bloquerait le compte de l'appareil.
      if (erreur instanceof Error && "raison" in erreur && erreur.raison === "identifiants_refuses") throw erreur;
      console.log(`Lecture manquée (${decrire(erreur)}), nouvel essai.`);
    }
  }
}

const decrire = (erreur: unknown): string => (erreur instanceof Error ? ("raison" in erreur ? String(erreur.raison) : erreur.message) : "inconnue");

async function lancer(): Promise<void> {
  const liste = await obtenirBase().select().from(badgeuses).limit(200);
  if (!cible) {
    for (const b of liste) console.log([b.code ?? "(sans code)", b.numeroSerie, b.marque, b.modele ?? "-", b.adresse].join(" | "));
    if (liste.length === 0) console.log("Aucune badgeuse dans la base.");
    return;
  }
  const badgeuse = liste.find(({ code, numeroSerie }) => code === cible || numeroSerie === cible);
  if (!badgeuse) throw new Error("Badgeuse introuvable : lancez la commande sans rien pour voir la liste.");
  if (action !== "surveiller" && !/^\d{1,9}$/.test(numero ?? "")) throw new Error("Action ou numéro manquant : surveiller, droit <n°>, sans-porte <n°> ou avec-porte <n°>.");

  if (badgeuse.marque !== "hikvision") {
    if (action === "surveiller") return surveiller(lecteurF22(badgeuse.adresse));
    if (action !== "droit") throw new Error("Sur une ZKTeco, ce script ne modifie rien : seulement « surveiller » et « droit ».");
    const { existe, permissions } = await droitF22(badgeuse.adresse, numero);
    console.log(existe ? `Personne ${numero} : ${permissions > 0 ? "AVEC" : "SANS"} droit de porte (${permissions} permission(s)).` : `Personne ${numero} absente de l'appareil.`);
    return;
  }

  const motDePasse = badgeuse.motDePasseChiffre ? dechiffrerMotDePasseAppareil(badgeuse.motDePasseChiffre) : null;
  if (!badgeuse.identifiantAppareil || motDePasse === null) throw new Error("Identifiants de l'appareil à saisir dans PS Time (Modifier la badgeuse).");
  if (badgeuse.identifiantsRefusesLe) throw new Error("Identifiants déjà refusés par l'appareil : à corriger dans PS Time avant l'essai.");
  const identifiants = { utilisateur: badgeuse.identifiantAppareil, motDePasse };
  if (action === "surveiller") return surveiller(lecteurHikvision(badgeuse.adresse, identifiants));

  const fiche = await ficheHikvision(badgeuse.adresse, identifiants, numero);
  if (!fiche) throw new Error(`Personne ${numero} absente de l'appareil.`);
  console.log(`Avant : ${fiche.porte}`);
  if (action === "droit") return;
  if (action !== "sans-porte" && action !== "avec-porte") throw new Error("Action inconnue.");
  await changerPorteHikvision(badgeuse.adresse, identifiants, numero, fiche, action === "avec-porte");
  console.log(`Après : ${(await ficheHikvision(badgeuse.adresse, identifiants, numero))?.porte}`);
  if (action === "sans-porte") console.log(`À la fin de l'essai, rendez le droit : npm run essai:porte -- ${cible} avec-porte ${numero}`);
}

try {
  await lancer();
  process.exit(0);
} catch (erreur) {
  console.error(`Échec : ${decrire(erreur)}`);
  process.exit(1);
}
