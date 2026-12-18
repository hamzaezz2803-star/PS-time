import "server-only";

import type { MarqueBadgeuse } from "@/lib/constantes";
import { type Curseurs, debutReleve } from "@/lib/metier/badgeuses/fichier-pointages";
import { COMMANDES_TAMPON_ZK, pointagesDuTampon } from "@/lib/metier/badgeuses/journal-zk";
import { COMMANDES_ZK, lireTailles } from "@/lib/metier/badgeuses/protocole-zk";
import { lireTablesC3 } from "./badgeuses-c3";
import { lireEvenementsHikvision, type IdentifiantsAppareil } from "./badgeuses-hikvision";
import { avecBadgeuse, ErreurBadgeuse } from "./badgeuses-liaison";

/**
 * Lecture des passages gardés dans la mémoire d'une badgeuse ZKTeco, quel que soit son mode :
 * - contrôle d'accès (F22, C3...) : table « transaction » du protocole C3 ;
 * - pointage (MB360, K40, iFace, uFace...) : journal des pointages du protocole ZK.
 * Les deux donnent les mêmes lignes (index, pin, verified, eventtype, time_second).
 */
export type ProtocoleBadgeuse = "c3" | "zk" | "isapi";

const CHAMPS_TRANSACTION = ["index", "pin", "verified", "eventtype", "time_second"] as const;

async function lireTransactionsC3(adresse: string): Promise<Record<string, string>[]> {
  const [lignes] = await lireTablesC3(adresse, [{ table: "transaction", champs: CHAMPS_TRANSACTION }]);
  return lignes;
}

async function lireJournalZk(adresse: string): Promise<Record<string, string>[]> {
  return avecBadgeuse(adresse, async (liaison) => {
    const tailles = await liaison.commander(COMMANDES_ZK.lireTailles);
    const nombre = tailles ? lireTailles(tailles)?.pointages : null;
    if (nombre === null || nombre === undefined || nombre < 0) throw new ErreurBadgeuse("non_reconnue");
    if (nombre === 0) return [];
    const tampon = await liaison.lireTampon(COMMANDES_TAMPON_ZK.journalPointages);
    const lignes = tampon ? pointagesDuTampon(tampon, nombre) : null;
    if (!lignes) throw new ErreurBadgeuse("non_reconnue");
    return lignes;
  });
}

type ProtocoleZkteco = Exclude<ProtocoleBadgeuse, "isapi">;
const LECTURES: Record<ProtocoleZkteco, (adresse: string) => Promise<Record<string, string>[]>> = { c3: lireTransactionsC3, zk: lireJournalZk };

/** Ce qu'il faut pour relire une badgeuse, quelle que soit sa marque. */
export type BadgeuseARelire = { adresse: string; marque: MarqueBadgeuse; identifiants: IdentifiantsAppareil | null; curseurs: Curseurs };

/**
 * Passages en mémoire et protocole qui a répondu. Hikvision : ISAPI, à partir de la dernière
 * transaction traitée. ZKTeco : protocole déjà connu seul ; sinon le contrôle d'accès, puis le
 * pointage. Une badgeuse injoignable n'est pas essayée une seconde fois.
 */
export async function lireMemoireBadgeuse(badgeuse: BadgeuseARelire, connu: ProtocoleBadgeuse | null): Promise<{ lignes: Record<string, string>[]; protocole: ProtocoleBadgeuse }> {
  const { adresse } = badgeuse;
  if (badgeuse.marque === "hikvision") {
    if (!badgeuse.identifiants) throw new ErreurBadgeuse("identifiants_manquants");
    return { lignes: await lireEvenementsHikvision(adresse, badgeuse.identifiants, debutReleve(badgeuse.curseurs)), protocole: "isapi" };
  }
  const ordre: ProtocoleZkteco[] = connu && connu !== "isapi" ? [connu] : ["c3", "zk"];
  let derniere: unknown = new ErreurBadgeuse("non_reconnue");
  for (const protocole of ordre) {
    try {
      return { lignes: await LECTURES[protocole](adresse), protocole };
    } catch (erreur) {
      if (erreur instanceof ErreurBadgeuse && erreur.raison === "injoignable") throw erreur;
      derniere = erreur;
    }
  }
  throw derniere;
}
