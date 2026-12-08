import "server-only";

import { Socket } from "node:net";
import { DELAI_REPONSE_BADGEUSE_MS, PORT_BADGEUSE } from "@/lib/constantes";
import {
  COMMANDES_C3,
  construireTrame,
  demanderLignes,
  demanderParametres,
  lireConfiguration,
  lireLignes,
  lireParametres,
  lireSession,
  lireTrame,
  REPONSE_C3_OK,
  type SessionC3,
} from "@/lib/metier/badgeuses/protocole-c3";
import { ErreurBadgeuse } from "./badgeuses-liaison";

/** Connexion ouverte, ou échec après le délai. */
function ouvrir(adresse: string): Promise<Socket> {
  return new Promise((resoudre, rejeter) => {
    const socket = new Socket();
    const echouer = () => {
      socket.destroy();
      rejeter(new ErreurBadgeuse("injoignable"));
    };
    socket.setTimeout(DELAI_REPONSE_BADGEUSE_MS, echouer);
    // Gardé jusqu'à la fin : une coupure tardive ne doit jamais arrêter le serveur.
    socket.on("error", echouer);
    socket.connect(PORT_BADGEUSE, adresse, () => resoudre(socket));
  });
}

/** Envoie une commande et attend sa réponse ; un refus de l'appareil est une erreur. */
function echanger(socket: Socket, commande: number, donnees: readonly number[], session: SessionC3 | null): Promise<Uint8Array> {
  return new Promise((resoudre, rejeter) => {
    const morceaux: Buffer[] = [];
    const terminer = (resultat: Uint8Array | ErreurBadgeuse) => {
      clearTimeout(minuterie);
      socket.off("data", recevoir);
      if (resultat instanceof ErreurBadgeuse) rejeter(resultat);
      else resoudre(resultat);
    };
    const recevoir = (morceau: Buffer) => {
      morceaux.push(morceau);
      const reponse = lireTrame(Buffer.concat(morceaux));
      if (reponse === "incomplet") return;
      terminer(reponse?.commande === REPONSE_C3_OK ? reponse.contenu : new ErreurBadgeuse("non_reconnue"));
    };
    const minuterie = setTimeout(() => terminer(new ErreurBadgeuse("muette")), DELAI_REPONSE_BADGEUSE_MS);
    socket.on("data", recevoir);
    socket.write(construireTrame(commande, donnees, session));
    if (session) session.requete = (session.requete + 1) & 0xffff;
  });
}

/** Identité d'une badgeuse en contrôle d'accès (numéro de série, nom, version), lue par le protocole C3. */
export async function lireParametresC3(adresse: string, noms: readonly string[]): Promise<Map<string, string>> {
  const socket = await ouvrir(adresse);
  try {
    const session = lireSession(await echanger(socket, COMMANDES_C3.connecter, [], null));
    if (!session) throw new ErreurBadgeuse("non_reconnue");
    const parametres = lireParametres(await echanger(socket, COMMANDES_C3.parametres, demanderParametres(noms), session));
    await echanger(socket, COMMANDES_C3.deconnecter, [], session).catch(() => undefined);
    return parametres;
  } finally {
    socket.destroy();
  }
}

type Lecture = { table: string; champs: readonly string[] };

/**
 * Lit des tables d'une badgeuse en contrôle d'accès, champs demandés seulement (jamais une
 * empreinte). Une seule connexion, toujours refermée.
 */
export async function lireTablesC3(adresse: string, lectures: readonly Lecture[]): Promise<Record<string, string>[][]> {
  const socket = await ouvrir(adresse);
  try {
    const session = lireSession(await echanger(socket, COMMANDES_C3.connecter, [], null));
    if (!session) throw new ErreurBadgeuse("non_reconnue");
    const tables = lireConfiguration(await echanger(socket, COMMANDES_C3.configuration, [], session));
    const resultats: Record<string, string>[][] = [];
    for (const { table: nom, champs } of lectures) {
      const table = tables.get(nom);
      const demande = table && demanderLignes(table, champs);
      const lignes = table && demande ? lireLignes(await echanger(socket, COMMANDES_C3.lire, demande, session), table, champs) : null;
      if (!lignes) throw new ErreurBadgeuse("non_reconnue");
      resultats.push(lignes);
    }
    await echanger(socket, COMMANDES_C3.deconnecter, [], session).catch(() => undefined);
    return resultats;
  } finally {
    socket.destroy();
  }
}
