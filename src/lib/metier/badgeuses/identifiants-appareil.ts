import type { MarqueBadgeuse } from "../../constantes.ts";

/**
 * Identifiants d'une badgeuse qui en exige (Hikvision). Le mot de passe n'arrive ici que chiffré ;
 * « undefined » = champ laissé vide, celui déjà enregistré est gardé.
 */
type Actuels = { identifiant: string | null; motDePasseChiffre: string | null };
type Saisis = { identifiant: string | null; motDePasseChiffre: string | undefined };
type Colonnes = { identifiantAppareil?: string | null; motDePasseChiffre?: string | null; identifiantsRefusesLe?: null };

/** Colonnes à écrire ; un identifiant sans aucun mot de passe connu est refusé. Tout changement oublie le refus précédent. */
export function changementIdentifiants(actuels: Actuels, saisis: Saisis): { ok: true; colonnes: Colonnes } | { ok: false } {
  if (saisis.identifiant === null) return { ok: true, colonnes: { identifiantAppareil: null, motDePasseChiffre: null, identifiantsRefusesLe: null } };
  const motDePasseChiffre = saisis.motDePasseChiffre ?? actuels.motDePasseChiffre;
  if (motDePasseChiffre === null) return { ok: false };
  const change = saisis.motDePasseChiffre !== undefined || saisis.identifiant !== actuels.identifiant;
  return { ok: true, colonnes: change ? { identifiantAppareil: saisis.identifiant, motDePasseChiffre, identifiantsRefusesLe: null } : {} };
}

export type EtatIdentifiants = "inutiles" | "a_saisir" | "enregistres" | "refuses";

/** Ce que montre la page Badgeuses : rien pour une ZKTeco, sinon à saisir, enregistrés ou refusés par l'appareil. */
export function etatIdentifiants(marque: MarqueBadgeuse, identifiant: string | null, refusesLe: Date | null): EtatIdentifiants {
  if (marque === "zkteco") return "inutiles";
  if (identifiant === null) return "a_saisir";
  return refusesLe ? "refuses" : "enregistres";
}
