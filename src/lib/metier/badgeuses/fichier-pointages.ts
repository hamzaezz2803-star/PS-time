/**
 * Fichier texte journalier des pointages lus sur les badgeuses par le service de synchronisation
 * (scripts/service-pointages.mts) : une ligne par pointage, en ajout seulement, jamais réécrit.
 * Fonctions pures, testées dans fichier-pointages.test.ts.
 */
import type { MoyenPointage } from "../../constantes.ts";
import type { EtatPointage } from "../../validation/pointage.ts";
import { moyenDuPassage, type Passage } from "./adms.ts";

export const ENTETE_FICHIER_POINTAGES = "date;heure;matricule;nom_prenom;type;mode;id_pointeuse;statut_sync_bdd";

/**
 * OK : en base. ECHEC : base injoignable, rattrapé plus tard. RATTRAPE : ligne ajoutée quand un
 * pointage écrit ECHEC arrive en base. BADGE_INCONNU : aucun employé n'a ce numéro de badge.
 * NON_AUTORISE : l'employé n'a pas d'autorisation sur cette badgeuse ce jour-là.
 */
export type StatutSynchro = "OK" | "ECHEC" | "RATTRAPE" | "BADGE_INCONNU" | "NON_AUTORISE";

const TYPES: Record<EtatPointage, string> = {
  entree: "ENTREE",
  sortie: "SORTIE",
  debut_pause: "PAUSE_DEBUT",
  fin_pause: "PAUSE_FIN",
  debut_mission: "MISSION_DEBUT",
  fin_mission: "MISSION_FIN",
  debut_heures_sup: "HEURES_SUP_DEBUT",
  fin_heures_sup: "HEURES_SUP_FIN",
};

const MODES: Record<MoyenPointage, string> = { carte: "BADGE", empreinte: "EMPREINTE", mot_de_passe: "MOT_DE_PASSE", visage: "VISAGE" };

/** Mode écrit dans le fichier ; INCONNU si l'appareil ne le dit pas clairement (rien n'est deviné). */
export function modeDuPassage(passage: Pick<Passage, "verification" | "evenement">): string {
  const moyen = moyenDuPassage(passage);
  return moyen ? MODES[moyen] : "INCONNU";
}

export type LignePointage = {
  jour: string;
  heure: string;
  matricule: string;
  nomPrenom: string;
  etat: EtatPointage | null;
  mode: string;
  idPointeuse: string;
  statut: StatutSynchro;
};

/** Le séparateur et les retours à la ligne d'un nom ne doivent jamais casser une ligne. */
const champ = (texte: string): string => texte.replace(/[;\r\n]+/g, " ").trim();

export const ligneFichier = (ligne: LignePointage): string =>
  [ligne.jour, ligne.heure, champ(ligne.matricule), champ(ligne.nomPrenom), ligne.etat ? TYPES[ligne.etat] : "", ligne.mode, champ(ligne.idPointeuse), ligne.statut].join(";");

/**
 * Ligne d'un passage. Sans employé reconnu, le nom porte le numéro lu par la badgeuse : la
 * sauvegarde garde ainsi la trace d'un badge qui sera attribué plus tard.
 */
export function ligneDuPassage(
  passage: Pick<Passage, "jour" | "heure" | "secondes" | "numeroBadge" | "verification" | "evenement">,
  employe: { matricule: string; nomPrenom: string } | null,
  etat: EtatPointage | null,
  idPointeuse: string,
  statut: StatutSynchro,
): LignePointage {
  return {
    jour: passage.jour,
    heure: heureDuPassage(passage),
    matricule: employe?.matricule ?? "",
    nomPrenom: employe?.nomPrenom ?? `Badge ${passage.numeroBadge}`,
    etat,
    mode: modeDuPassage(passage),
    idPointeuse,
    statut,
  };
}

/** Intervalle entre deux relevés, en secondes : la valeur réglée si elle est dans les bornes, sinon celle par défaut. */
export function intervalleSynchro(texte: string | undefined, parDefaut: number, minimum: number, maximum: number): number {
  const valeur = Number(texte);
  return Number.isInteger(valeur) && valeur >= minimum && valeur <= maximum ? valeur : parDefaut;
}

/** Dossiers et nom du fichier d'un jour « AAAA-MM-JJ » : AAAA/MM/pointages_AAAA-MM-JJ.txt. */
export const cheminDuJour = (jour: string): [string, string, string] => [jour.slice(0, 4), jour.slice(5, 7), `pointages_${jour}.txt`];

/** Heure « HH:MM:SS » d'un passage, telle que la badgeuse l'affiche (heure de Casablanca). */
export const heureDuPassage = (passage: Pick<Passage, "heure" | "secondes">): string => `${passage.heure}:${String(passage.secondes).padStart(2, "0")}`;

/**
 * Employé d'un numéro reconnu par la badgeuse, dans la copie locale de la liste : mêmes règles que
 * la base (employeDuNumero) : badge exact, sinon le seul dont les chiffres du badge donnent ce numéro.
 */
export function employeDuNumeroLocal<T extends { numeroBadge: string }>(liste: readonly T[], numero: string): T | null {
  const exact = liste.find((employe) => employe.numeroBadge.toLowerCase() === numero.toLowerCase());
  if (exact) return exact;
  const parChiffres = liste.filter((employe) => employe.numeroBadge.replace(/\D/g, "").replace(/^0+/, "") === numero);
  return parChiffres.length === 1 ? parChiffres[0] : null;
}

/** Dernière transaction écrite dans le fichier, et dernière arrivée en base (-1 : aucune). */
export type Curseurs = { fichier: number; base: number };

/**
 * Transactions à reprendre : celles qui ne sont pas encore en base (les plus récentes n'étant pas
 * encore dans le fichier non plus), dans l'ordre. Si la mémoire de la badgeuse a été vidée, tout repart de zéro.
 */
export function transactionsAReprendre<T extends Readonly<Record<string, string>>>(lignes: readonly T[], curseurs: Curseurs): { aReprendre: T[]; curseurs: Curseurs } {
  const maximum = lignes.reduce((plusGrand, ligne) => Math.max(plusGrand, Number(ligne.index)), -1);
  const depart = maximum < curseurs.fichier ? { fichier: -1, base: -1 } : curseurs;
  const aReprendre = lignes.filter((ligne) => Number(ligne.index) > depart.base).sort((a, b) => Number(a.index) - Number(b.index));
  return { aReprendre, curseurs: depart };
}

/**
 * Premier n° de transaction à demander à un appareil qui sait chercher « depuis un numéro »
 * (Hikvision) : la dernière transaction traitée est relue, pour qu'un relevé sans nouveauté ne
 * passe pas pour une mémoire vidée (voir transactionsAReprendre).
 */
export const debutReleve = (curseurs: Curseurs): number => Math.max(1, Math.min(curseurs.base, curseurs.fichier));

/** Issue d'un passage en base : enregistré (ou déjà présent), badge inconnu, ou base en échec. */
export type IssueBase = "ok" | "inconnu" | "non_autorise" | "echec";

/**
 * Statut de la ligne à ajouter au fichier, null si rien à ajouter. Un passage déjà écrit ECHEC
 * reçoit une seconde ligne quand la base répond enfin (la première n'est jamais modifiée).
 */
export function statutAEcrire(dejaDansFichier: boolean, issue: IssueBase): StatutSynchro | null {
  if (issue === "inconnu") return "BADGE_INCONNU";
  if (issue === "non_autorise") return "NON_AUTORISE";
  if (!dejaDansFichier) return issue === "ok" ? "OK" : "ECHEC";
  return issue === "ok" ? "RATTRAPE" : null;
}
