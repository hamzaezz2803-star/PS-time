import "server-only";

import { randomBytes } from "node:crypto";
import { ANCIENNETE_PASSAGE_MAX_JOURS, DELAI_ISAPI_MS, EVENEMENTS_HIKVISION_PAR_CYCLE_MAX, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { corpsRechercheEvenements, enteteDigest, lirePageEvenements } from "@/lib/metier/badgeuses/hikvision";
import { ErreurBadgeuse } from "./badgeuses-liaison";

/**
 * Liaison avec un terminal Hikvision par ISAPI (HTTP sur le réseau local, authentification Digest).
 * Lecture seule : fiche, heure et événements. Le mot de passe n'est jamais journalisé.
 */
export type IdentifiantsAppareil = { utilisateur: string; motDePasse: string };

const CHEMIN_EVENEMENTS = "/ISAPI/AccessControl/AcsEvent?format=json";

async function envoyer(url: string, methode: string, corps: string | undefined, autorisation?: string): Promise<Response> {
  try {
    return await fetch(url, {
      method: methode,
      body: corps,
      headers: { "Content-Type": "application/json", ...(autorisation ? { Authorization: autorisation } : {}) },
      signal: AbortSignal.timeout(DELAI_ISAPI_MS),
    });
  } catch {
    throw new ErreurBadgeuse("injoignable");
  }
}

/** Requête ISAPI : premier essai, puis réponse au défi Digest ; refus des identifiants signalé. */
export async function requeteIsapi(adresse: string, identifiants: IdentifiantsAppareil, methode: "GET" | "POST", chemin: string, corps?: string): Promise<Response> {
  const url = `http://${adresse}${chemin}`;
  const premiere = await envoyer(url, methode, corps);
  if (premiere.status !== 401) return premiere;
  await premiere.body?.cancel();
  const entete = enteteDigest(premiere.headers.get("www-authenticate") ?? "", { methode, chemin, ...identifiants, cnonce: randomBytes(8).toString("hex") });
  if (!entete) throw new ErreurBadgeuse("non_reconnue");
  const reponse = await envoyer(url, methode, corps, entete);
  if (reponse.status === 401) {
    await reponse.body?.cancel();
    throw new ErreurBadgeuse("identifiants_refuses");
  }
  return reponse;
}

async function lirePage(adresse: string, identifiants: IdentifiantsAppareil, corps: string) {
  const reponse = await requeteIsapi(adresse, identifiants, "POST", CHEMIN_EVENEMENTS, corps);
  if (!reponse.ok) return { statut: reponse.status, page: null };
  return { statut: reponse.status, page: lirePageEvenements(await reponse.json().catch(() => null)) };
}

const dateIsapi = (date: Date): string => `${date.toISOString().slice(0, 19)}+00:00`;

/**
 * Corps d'une recherche par période, pour un appareil qui ne cherche pas par numéro :
 * les événements des jours que PS Time accepte encore (les plus anciens seraient ignorés).
 */
function corpsParPeriode(position: number): string {
  const maintenant = Date.now();
  const { AcsEventCond } = JSON.parse(corpsRechercheEvenements(0, position));
  delete AcsEventCond.beginSerialNo;
  AcsEventCond.startTime = dateIsapi(new Date(maintenant - ANCIENNETE_PASSAGE_MAX_JOURS * UN_JOUR_MILLISECONDES));
  AcsEventCond.endTime = dateIsapi(new Date(maintenant + UN_JOUR_MILLISECONDES));
  return JSON.stringify({ AcsEventCond });
}

/**
 * Événements à partir du n° « depuis », au format de la mémoire ZKTeco, au plus
 * EVENEMENTS_HIKVISION_PAR_CYCLE_MAX (le reste au cycle suivant).
 */
export async function lireEvenementsHikvision(adresse: string, identifiants: IdentifiantsAppareil, depuis: number): Promise<Record<string, string>[]> {
  const lignes: Record<string, string>[] = [];
  let parPeriode = false;
  while (lignes.length < EVENEMENTS_HIKVISION_PAR_CYCLE_MAX) {
    const corps = parPeriode ? corpsParPeriode(lignes.length) : corpsRechercheEvenements(depuis, lignes.length);
    const { statut, page } = await lirePage(adresse, identifiants, corps);
    // Ancien micrologiciel : la recherche par numéro est refusée, on cherche par période.
    if (statut === 400 && !parPeriode && lignes.length === 0) {
      parPeriode = true;
      continue;
    }
    if (!page) throw new ErreurBadgeuse("non_reconnue");
    lignes.push(...page.lignes);
    if (!page.encore) break;
  }
  return parPeriode ? lignes.filter((ligne) => Number(ligne.index) >= depuis) : lignes;
}

/** Écart entre l'heure de l'appareil et celle du serveur, en secondes (positif : il avance). */
export async function lireHeureHikvision(adresse: string, identifiants: IdentifiantsAppareil): Promise<number | null> {
  const reponse = await requeteIsapi(adresse, identifiants, "GET", "/ISAPI/System/time");
  if (!reponse.ok) return null;
  const heure = (await reponse.text()).match(/<localTime>([^<]+)<\/localTime>/)?.[1];
  const instant = heure ? new Date(heure) : null;
  return instant && !Number.isNaN(instant.getTime()) ? Math.round((instant.getTime() - Date.now()) / 1000) : null;
}
