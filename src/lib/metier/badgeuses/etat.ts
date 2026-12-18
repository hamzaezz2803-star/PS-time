/**
 * État d'une badgeuse tel que lu sur le réseau (jamais stocké) et petites règles d'affichage.
 * Fonctions pures, testées dans etat.test.ts.
 */
import type { MarqueBadgeuse } from "../../constantes.ts";
import type { HeureLocale } from "./protocole-zk.ts";
import { comparerAdresses } from "./reseau.ts";

/**
 * en_ligne : la badgeuse répond ; protegee : elle exige un mot de passe de communication ;
 * muette : le port des badgeuses est ouvert, mais l'appareil ne répond à aucune commande ;
 * injoignable : personne à cette adresse ; non_reconnue : un appareil répond, mais pas comme une badgeuse ;
 * non_prise_en_charge : badgeuse d'une marque reconnue sur le réseau dont PS Time ne relève pas encore les pointages.
 */
export type StatutBadgeuse = "en_ligne" | "protegee" | "muette" | "injoignable" | "non_reconnue" | "non_prise_en_charge";

/** Marques reconnues sur le réseau : celles prises en charge, et d'autres seulement détectées (par leur port). */
export type MarqueDetectee = MarqueBadgeuse | "dahua" | "suprema" | "anviz";

export type EtatBadgeuse = {
  adresse: string;
  statut: StatutBadgeuse;
  marque: MarqueDetectee;
  nom: string | null;
  numeroSerie: string | null;
  version: string | null;
  /** Heure affichée par la badgeuse (AAAA-MM-JJ HH:MM:SS), null si elle n'a pas été lue. */
  heureAppareil: string | null;
  /** Écart avec l'heure du serveur en secondes (positif : la badgeuse avance). */
  ecartSecondes: number | null;
  utilisateurs: number | null;
  pointages: number | null;
  /** Instant de la lecture (ISO). */
  verifieLe: string;
};

export type EtatHeure = "a_l_heure" | "a_regler" | "inconnue";

export function etatHeure(ecartSecondes: number | null, tolereSecondes: number): EtatHeure {
  if (ecartSecondes === null) return "inconnue";
  return Math.abs(ecartSecondes) <= tolereSecondes ? "a_l_heure" : "a_regler";
}

/** Heure murale d'un instant dans un fuseau (celle que la badgeuse doit afficher). */
export function heureLocale(date: Date, fuseau: string): HeureLocale {
  const parties = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const valeur = (type: Intl.DateTimeFormatPartTypes) => Number(parties.find((partie) => partie.type === type)?.value ?? 0);
  return { annee: valeur("year"), mois: valeur("month"), jour: valeur("day"), heures: valeur("hour"), minutes: valeur("minute"), secondes: valeur("second") };
}

const deuxChiffres = (nombre: number) => String(nombre).padStart(2, "0");

/** « 2026-11-27 08:05:42 » : forme lisible et triable, sans fuseau. */
export function texteHeureLocale(h: HeureLocale): string {
  return `${h.annee}-${deuxChiffres(h.mois)}-${deuxChiffres(h.jour)} ${deuxChiffres(h.heures)}:${deuxChiffres(h.minutes)}:${deuxChiffres(h.secondes)}`;
}

/** Une heure lue est vraisemblable (une badgeuse sans pile peut renvoyer n'importe quoi). */
export const heureVraisemblable = (h: HeureLocale): boolean =>
  h.annee >= 2000 && h.annee <= 2099 && h.mois >= 1 && h.mois <= 12 && h.jour >= 1 && h.jour <= 31 && h.heures < 24 && h.minutes < 60 && h.secondes < 60;

/** Badgeuses en ligne d'abord, puis par adresse. */
const RANG_STATUT: Record<StatutBadgeuse, number> = { en_ligne: 0, protegee: 1, muette: 2, non_prise_en_charge: 3, non_reconnue: 4, injoignable: 5 };

/** Appareils montrés après une recherche : une badgeuse muette est montrée, pour que l'on sache quoi régler. */
export const estAAfficher = (statut: StatutBadgeuse): boolean => statut === "en_ligne" || statut === "protegee" || statut === "muette" || statut === "non_prise_en_charge";

export function trierBadgeuses(badgeuses: readonly EtatBadgeuse[]): EtatBadgeuse[] {
  return [...badgeuses].sort((a, b) => RANG_STATUT[a.statut] - RANG_STATUT[b.statut] || comparerAdresses(a.adresse, b.adresse));
}

/** Remplace la badgeuse de même adresse, ou l'ajoute. */
export function fusionnerBadgeuse(badgeuses: readonly EtatBadgeuse[], nouvelle: EtatBadgeuse): EtatBadgeuse[] {
  const autres = badgeuses.filter((badgeuse) => badgeuse.adresse !== nouvelle.adresse);
  return [...autres, nouvelle];
}

/**
 * Résultats de plusieurs recherches (ZKTeco, SADP, ports d'autres marques) : une seule fiche par
 * adresse, la mieux reconnue (statut le plus utile ; à égalité, la première trouvée).
 */
export function fusionnerRecherches(...recherches: readonly (readonly EtatBadgeuse[])[]): EtatBadgeuse[] {
  const parAdresse = new Map<string, EtatBadgeuse>();
  for (const etat of recherches.flat()) {
    const deja = parAdresse.get(etat.adresse);
    if (!deja || RANG_STATUT[etat.statut] < RANG_STATUT[deja.statut]) parAdresse.set(etat.adresse, etat);
  }
  return [...parAdresse.values()];
}
