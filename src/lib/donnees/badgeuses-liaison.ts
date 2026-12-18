import "server-only";

import { Socket } from "node:net";
import { DELAI_REPONSE_BADGEUSE_MS, PORT_BADGEUSE } from "@/lib/constantes";
import { COMMANDES_TAMPON_ZK, demandeMorceau, demandeTampon, morceaux, tailleDuTampon } from "@/lib/metier/badgeuses/journal-zk";
import { COMMANDES_ZK, NUMERO_REPONSE_INITIAL, REPONSES_ZK, construirePaquet, longueurPaquet, lireReponse, type ReponseZk } from "@/lib/metier/badgeuses/protocole-zk";

/** Pourquoi une liaison a échoué : traduit en statut lisible par l'appelant. */
export type RaisonEchec = "injoignable" | "muette" | "non_reconnue" | "protegee" | "identifiants_manquants" | "identifiants_refuses";

export class ErreurBadgeuse extends Error {
  constructor(readonly raison: RaisonEchec) {
    super(`Badgeuse : ${raison}`);
    this.name = "ErreurBadgeuse";
  }
}

/** Ouvre la connexion TCP ; échoue après le délai si personne ne répond. */
function ouvrirSocket(adresse: string, delaiMs: number, port = PORT_BADGEUSE): Promise<Socket> {
  return new Promise((resoudre, rejeter) => {
    const socket = new Socket();
    // Une erreur réseau tardive ne doit jamais arrêter le serveur : elle est traitée par « close ».
    socket.on("error", () => undefined);
    const minuterie = setTimeout(() => echouer(), delaiMs);
    const echouer = () => {
      clearTimeout(minuterie);
      socket.destroy();
      rejeter(new ErreurBadgeuse("injoignable"));
    };
    socket.once("error", echouer);
    socket.connect(port, adresse, () => {
      clearTimeout(minuterie);
      socket.off("error", echouer);
      resoudre(socket);
    });
  });
}

/** Vrai si le port (par défaut celui des ZKTeco) est ouvert à cette adresse (recherche rapide, rien n'est envoyé). */
export async function portOuvert(adresse: string, delaiMs: number, port = PORT_BADGEUSE): Promise<boolean> {
  try {
    const socket = await ouvrirSocket(adresse, delaiMs, port);
    socket.destroy();
    return true;
  } catch {
    return false;
  }
}

type Attente = { resoudre: (reponse: ReponseZk) => void; rejeter: (erreur: ErreurBadgeuse) => void; minuterie: NodeJS.Timeout };

/**
 * Paquets reçus, rendus un par un dans l'ordre : une réponse peut en compter plusieurs (données
 * en tampon), et plusieurs peuvent arriver dans le même envoi réseau.
 */
function lecteurDePaquets(socket: Socket): () => Promise<ReponseZk> {
  let recu = new Uint8Array();
  let estFerme = false;
  let attente: Attente | null = null;

  const terminer = (resultat: ReponseZk | ErreurBadgeuse) => {
    if (!attente) return;
    const { resoudre, rejeter, minuterie } = attente;
    attente = null;
    clearTimeout(minuterie);
    if (resultat instanceof ErreurBadgeuse) rejeter(resultat);
    else resoudre(resultat);
  };
  const essayer = () => {
    if (!attente) return;
    const reponse = lireReponse(recu);
    if (reponse === null) return terminer(new ErreurBadgeuse("non_reconnue"));
    if (reponse !== "incomplet") {
      recu = recu.slice(longueurPaquet(recu) ?? recu.length);
      return terminer(reponse);
    }
    // La connexion est ouverte : l'appareil est là, mais il se tait ou raccroche.
    if (estFerme) terminer(new ErreurBadgeuse("muette"));
  };

  socket.on("data", (morceau: Buffer) => {
    const suite = new Uint8Array(recu.length + morceau.length);
    suite.set(recu);
    suite.set(morceau, recu.length);
    recu = suite;
    essayer();
  });
  const surCoupure = () => {
    estFerme = true;
    essayer();
  };
  socket.on("close", surCoupure);
  socket.on("error", surCoupure);

  return () =>
    new Promise((resoudre, rejeter) => {
      attente = { resoudre, rejeter, minuterie: setTimeout(() => terminer(new ErreurBadgeuse("muette")), DELAI_REPONSE_BADGEUSE_MS) };
      essayer();
    });
}

export type LiaisonBadgeuse = {
  /** Envoie une commande ; null si la badgeuse la refuse (modèle qui ne la connaît pas). */
  commander(commande: number, donnees?: Uint8Array): Promise<Uint8Array | null>;
  /** Lit une table mise en tampon (journal des pointages) ; null si la badgeuse la refuse. */
  lireTampon(commande: number): Promise<Uint8Array | null>;
};

/**
 * Ouvre une session avec la badgeuse, exécute le travail, puis ferme toujours proprement.
 * Une seule commande à la fois : la badgeuse répond dans l'ordre.
 */
export async function avecBadgeuse<T>(adresse: string, travail: (liaison: LiaisonBadgeuse) => Promise<T>): Promise<T> {
  const socket = await ouvrirSocket(adresse, DELAI_REPONSE_BADGEUSE_MS);
  const suivant = lecteurDePaquets(socket);
  let session = 0;
  let numero = NUMERO_REPONSE_INITIAL;
  const recevoir = async () => {
    const reponse = await suivant();
    numero = reponse.numero;
    return reponse;
  };
  const envoyer = (commande: number, donnees?: Uint8Array) => {
    socket.write(construirePaquet(commande, session, numero, donnees));
    return recevoir();
  };

  /** Un morceau du tampon : en un paquet, ou annoncé puis envoyé en plusieurs paquets suivis d'un accord. */
  const lireMorceau = async (debut: number, taille: number): Promise<Uint8Array | null> => {
    const reponse = await envoyer(COMMANDES_TAMPON_ZK.lireTampon, demandeMorceau(debut, taille));
    if (reponse.commande === COMMANDES_TAMPON_ZK.donnees) return reponse.donnees;
    if (reponse.commande !== COMMANDES_TAMPON_ZK.preparerDonnees) return null;
    const parties: Uint8Array[] = [];
    let recus = 0;
    while (recus < taille) {
      const partie = await recevoir();
      if (partie.commande !== COMMANDES_TAMPON_ZK.donnees) return null;
      parties.push(partie.donnees);
      recus += partie.donnees.length;
    }
    await recevoir();
    return Buffer.concat(parties);
  };

  const liaison: LiaisonBadgeuse = {
    async commander(commande, donnees) {
      const reponse = await envoyer(commande, donnees);
      return reponse.commande === REPONSES_ZK.ok ? reponse.donnees : null;
    },
    async lireTampon(commande) {
      const reponse = await envoyer(COMMANDES_TAMPON_ZK.preparerTampon, demandeTampon(commande));
      if (reponse.commande === COMMANDES_TAMPON_ZK.donnees) return reponse.donnees;
      const total = reponse.commande === REPONSES_ZK.ok ? tailleDuTampon(reponse.donnees) : null;
      if (total === null) return null;
      const parties: Uint8Array[] = [];
      try {
        for (const { debut, taille } of morceaux(total)) {
          const partie = await lireMorceau(debut, taille);
          if (!partie) return null;
          parties.push(partie);
        }
      } finally {
        await envoyer(COMMANDES_TAMPON_ZK.liberer).catch(() => null);
      }
      return Buffer.concat(parties);
    },
  };

  try {
    const connexion = await envoyer(COMMANDES_ZK.connexion);
    if (connexion.commande === REPONSES_ZK.nonAutorise) throw new ErreurBadgeuse("protegee");
    if (connexion.commande !== REPONSES_ZK.ok) throw new ErreurBadgeuse("non_reconnue");
    session = connexion.session;
    const resultat = await travail(liaison);
    await envoyer(COMMANDES_ZK.sortie).catch(() => null);
    return resultat;
  } finally {
    socket.destroy();
  }
}
