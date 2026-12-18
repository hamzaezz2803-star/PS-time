/**
 * Protocole ADMS (PUSH) des badgeuses ZKTeco réglées en contrôle d'accès : c'est la badgeuse qui
 * appelle le serveur (/iclock/...). Réduit à ce dont PS Time a besoin : l'enregistrement de
 * l'appareil et ses passages. Fonctions pures, testées dans adms.test.ts.
 * Aucune empreinte n'est demandée ni lue (décision du 24/11/2026).
 */
import { ANCIENNETE_PASSAGE_MAX_JOURS, FUSEAU_HORAIRE, type MoyenPointage, UN_JOUR_MILLISECONDES } from "../../constantes.ts";
import { estDansLeFutur, heureLocaleVersUtc } from "../pointages.ts";
import { decoderHeure } from "./protocole-zk.ts";

const FORMAT_NUMERO_SERIE = /^[A-Za-z0-9-]{6,60}$/;
const FORMAT_NUMERO_BADGE = /^[A-Za-z0-9]{1,30}$/;
const FORMAT_HEURE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}):(\d{2})$/;
const LONGUEUR_MAX_TEXTE_APPAREIL = 60;

export const estNumeroSerie = (texte: string | null): texte is string => texte !== null && FORMAT_NUMERO_SERIE.test(texte);

/** Texte court et imprimable venant d'un appareil, null s'il est vide. */
const nettoyer = (texte: string | undefined): string | null => texte?.replace(/[^\x20-\x7e]/g, "").trim().slice(0, LONGUEUR_MAX_TEXTE_APPAREIL) || null;

/** Champs « clé=valeur » d'un texte découpé par le séparateur donné, clés en minuscules. */
function lireChamps(texte: string, separateur: RegExp): Map<string, string> {
  const champs = new Map<string, string>();
  for (const morceau of texte.split(separateur)) {
    const position = morceau.indexOf("=");
    if (position > 0) champs.set(morceau.slice(0, position).trim().replace(/^~/, "").toLowerCase(), morceau.slice(position + 1).trim());
  }
  return champs;
}

/** « DeviceType=acc,~DeviceName=F22,FirmVer=... » : identité envoyée à l'enregistrement. */
export function lireIdentite(corps: string): { modele: string | null; version: string | null } {
  const champs = lireChamps(corps, /[,\r\n]/);
  return { modele: nettoyer(champs.get("devicename")), version: nettoyer(champs.get("firmver")) };
}

/** Passage lu : heure murale de la badgeuse (sans fuseau) et événement de contrôle d'accès. */
export type Passage = { numeroBadge: string; jour: string; heure: string; secondes: number; evenement: number; verification: number | null };

const deuxChiffres = (nombre: number) => String(nombre).padStart(2, "0");

/** Heure « AAAA-MM-JJ HH:MM:SS » (temps réel) ou nombre codé (transaction). */
function lireHeurePassage(champs: ReadonlyMap<string, string>): Pick<Passage, "jour" | "heure" | "secondes"> | null {
  const texte = FORMAT_HEURE.exec(champs.get("time") ?? "");
  if (texte) return { jour: texte[1], heure: texte[2], secondes: Number(texte[3]) };
  const code = champs.get("time_second") ?? "";
  if (!/^\d{1,10}$/.test(code)) return null;
  const h = decoderHeure(Number(code));
  return { jour: `${h.annee}-${deuxChiffres(h.mois)}-${deuxChiffres(h.jour)}`, heure: `${deuxChiffres(h.heures)}:${deuxChiffres(h.minutes)}`, secondes: h.secondes };
}

/**
 * Passages d'un envoi : une ligne par événement, champs « clé=valeur » séparés par des
 * tabulations, précédés ou non de « transaction ». Une ligne sans personne ou illisible est ignorée.
 */
export const lirePassages = (corps: string): Passage[] => passagesDe(corps.split(/\r?\n/).map((ligne) => lireChamps(ligne.replace(/^transaction\s+/i, ""), /\t/)));

/** Passages lus directement dans la mémoire de la badgeuse (table « transaction »). */
export const passagesDeTransactions = (lignes: readonly Record<string, string>[]): Passage[] => passagesDe(lignes.map((ligne) => new Map(Object.entries(ligne))));

/** Lignes ajoutées depuis la dernière traitée ; toutes si la mémoire de la badgeuse a été vidée entre-temps. */
export function transactionsNouvelles(lignes: readonly Record<string, string>[], dernier: number | null): { nouvelles: Record<string, string>[]; dernier: number } {
  const maximum = lignes.reduce((plusGrand, ligne) => Math.max(plusGrand, Number(ligne.index)), 0);
  const depuis = dernier !== null && maximum >= dernier ? dernier : -1;
  return { nouvelles: lignes.filter((ligne) => Number(ligne.index) > depuis), dernier: maximum };
}

function passagesDe(lignes: readonly ReadonlyMap<string, string>[]): Passage[] {
  const passages: Passage[] = [];
  for (const champs of lignes) {
    const numeroBadge = champs.get("pin") ?? "";
    const evenement = champs.get("event") ?? champs.get("eventtype") ?? "";
    const heure = lireHeurePassage(champs);
    // « 0 » : événement de la porte, sans personne reconnue.
    if (!heure || numeroBadge === "0" || !FORMAT_NUMERO_BADGE.test(numeroBadge) || !/^\d{1,5}$/.test(evenement)) continue;
    const verification = champs.get("verifytype") ?? champs.get("verified") ?? "";
    passages.push({ numeroBadge, ...heure, evenement: Number(evenement), verification: /^\d{1,3}$/.test(verification) ? Number(verification) : null });
  }
  return passages;
}

/** Ouvertures normales : personne reconnue et acceptée (badge, empreinte, première carte, plusieurs cartes). */
const EVENEMENTS_REUSSIS: ReadonlySet<number> = new Set([0, 1, 2, 3, 14, 15, 16, 17, 18, 19]);

export const estPassageReussi = (evenement: number): boolean => EVENEMENTS_REUSSIS.has(evenement);

/**
 * Instant d'un passage réussi (heure de Casablanca affichée par la badgeuse), null s'il n'est pas
 * à enregistrer : ouverture refusée, heure illisible, dans le futur ou trop ancienne.
 */
export function instantDuPassage(passage: Passage, maintenant: Date): Date | null {
  if (!estPassageReussi(passage.evenement)) return null;
  const minute = heureLocaleVersUtc(passage.jour, passage.heure, FUSEAU_HORAIRE);
  if (!minute) return null;
  const horodatage = new Date(minute.getTime() + passage.secondes * 1000);
  const tropAncien = maintenant.getTime() - horodatage.getTime() > ANCIENNETE_PASSAGE_MAX_JOURS * UN_JOUR_MILLISECONDES;
  return tropAncien || estDansLeFutur(horodatage, maintenant) ? null : horodatage;
}

/** Codes de vérification ZKTeco qui désignent un seul moyen ; les modes combinés n'en désignent aucun. */
const MOYENS_VERIFICATION: ReadonlyMap<number, MoyenPointage> = new Map([
  [1, "empreinte"],
  [3, "mot_de_passe"],
  [4, "carte"],
  // Visage : seul le mode est noté, aucune image n'est lue.
  [15, "visage"],
]);
/** Ouvertures par empreinte, quand le code de vérification ne tranche pas. */
const EVENEMENTS_EMPREINTE: ReadonlySet<number> = new Set([14, 15, 16, 18]);

/** Moyen utilisé pour un passage, null si l'appareil ne le dit pas clairement (rien n'est deviné). */
export function moyenDuPassage({ verification, evenement }: Pick<Passage, "verification" | "evenement">): MoyenPointage | null {
  const exact = verification === null ? undefined : MOYENS_VERIFICATION.get(verification);
  return exact ?? (EVENEMENTS_EMPREINTE.has(evenement) ? "empreinte" : null);
}

const REGLAGES = [
  "ServerVersion=3.1.2",
  "ServerName=PSTime",
  "PushVersion=3.1.2",
  "ErrorDelay=30",
  "RequestDelay=10",
  "TransTimes=00:00",
  "TransInterval=1",
  // Les passages seulement : ni utilisateurs, ni empreintes.
  "TransTables=Transaction",
  "Realtime=1",
] as const;

/** Réglages rendus à une badgeuse autorisée (POST /iclock/push). */
export const reponseReglages = (session: string): string => [...REGLAGES, `SessionID=${session}`, "TimeoutSec=10"].join("\n");

/** Réponse à une badgeuse autorisée qui se présente (GET /iclock/cdata). */
export const reponseConnexion = (code: string, session: string): string => ["registry=ok", `RegistryCode=${code}`, reponseReglages(session)].join("\n");

export const reponseEnregistrement = (code: string): string => `RegistryCode=${code}`;

/** Une badgeuse est en ligne si elle a appelé le serveur récemment. */
export const estEnLigne = (dernierContact: Date, maintenant: Date, delaiMs: number): boolean => maintenant.getTime() - dernierContact.getTime() <= delaiMs;
