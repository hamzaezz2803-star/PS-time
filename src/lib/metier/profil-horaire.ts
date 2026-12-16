/**
 * Profils horaires (modèle Gestor Easy simplifié) : la journée de 00:00 à 24:00 découpée en
 * plages typées. Fonctions pures, testées dans profil-horaire.test.ts.
 *
 * Exemple « journée de 8 h » : 00-07 Interdite, 07-08 Extrémité, 08-12 Fixe, 12-14 Repas,
 * 14-18 Fixe, 18-19 Extrémité, 19-24 Interdite. Théorique = somme des plages fixes = 8 h.
 */
import { FIN_PROFIL_MAX_MINUTES, MINUTES_PAR_JOUR } from "./programme.ts";

export const TYPES_PLAGE = ["interdite", "neutralisee", "variable", "extremite", "fixe", "repas", "retard_tolere"] as const;
export type TypePlage = (typeof TYPES_PLAGE)[number];

/**
 * Une plage : de `debut` à `fin` (minutes depuis minuit, fin exclue, 1440 = 24:00).
 * `heureValidee` : extrémité seulement, heure retenue pour tout pointage fait dans la plage
 * (vide = la borne de la plage fixe voisine).
 */
export type Plage = { debut: number; fin: number; type: TypePlage; heureValidee?: number | null };

/** Modèle prêt à l'emploi proposé dans le formulaire (le schéma du responsable). */
export const PLAGES_JOURNEE_TYPE: Plage[] = [
  { debut: 0, fin: 420, type: "interdite" },
  { debut: 420, fin: 480, type: "extremite" },
  { debut: 480, fin: 720, type: "fixe" },
  { debut: 720, fin: 840, type: "repas" },
  { debut: 840, fin: 1080, type: "fixe" },
  { debut: 1080, fin: 1140, type: "extremite" },
  { debut: 1140, fin: MINUTES_PAR_JOUR, type: "interdite" },
];

/** Nuit de 22:00 à 06:00, de midi à midi (la nuit compte pour le jour où elle commence). */
export const PLAGES_NUIT_TYPE: Plage[] = [
  { debut: 0, fin: 720, type: "neutralisee" },
  { debut: 720, fin: 1260, type: "interdite" },
  { debut: 1260, fin: 1320, type: "extremite" },
  { debut: 1320, fin: 1800, type: "fixe" },
  { debut: 1800, fin: 1860, type: "extremite" },
  { debut: 1860, fin: 2160, type: "interdite" },
];

/** Vue de 24 h d'un profil : de minuit à minuit, ou de midi à midi le lendemain (service de nuit). */
export type Fenetre = "jour" | "nuit";
export const BORNES_FENETRE: Record<Fenetre, { debut: number; fin: number }> = {
  jour: { debut: 0, fin: MINUTES_PAR_JOUR },
  nuit: { debut: MINUTES_PAR_JOUR / 2, fin: MINUTES_PAR_JOUR * 1.5 },
};

/** De midi à midi si le profil déborde sur le lendemain, sans rien d'attendu avant midi ni après midi le lendemain. */
export function fenetreDesPlages(plages: readonly Plage[]): Fenetre {
  const { debut, fin } = BORNES_FENETRE.nuit;
  const derniere = plages.at(-1)?.fin ?? 0;
  const matinLibre = plages.every((plage) => plage.debut >= debut || plage.type === "neutralisee" || plage.type === "interdite");
  return derniere > MINUTES_PAR_JOUR && derniere <= fin && matinLibre ? "nuit" : "jour";
}

/** Plages coupées au début de la fenêtre (la matinée libre d'une nuit n'est pas montrée). */
export function plagesDansFenetre(plages: readonly Plage[], fenetre: Fenetre): Plage[] {
  const { debut } = BORNES_FENETRE[fenetre];
  return plages.filter((plage) => plage.fin > debut).map((plage) => ({ ...plage, debut: Math.max(plage.debut, debut) }));
}

export type HoraireSimple = { debut: number | null; fin: number | null; repas: { debut: number | null; fin: number | null } | null; marge: number | null };

/**
 * Plages d'un horaire donné en clair. Une fin avant le début est une nuit (de midi à midi) ; la marge
 * est une plage d'extrémité avant et après. Null si l'horaire ne tient pas dans 24 h.
 */
export function genererPlages({ debut, fin: finSaisie, repas, marge }: HoraireSimple): Plage[] | null {
  // Finir à minuit, c'est finir la journée à 24:00.
  const fin = finSaisie === 0 ? MINUTES_PAR_JOUR : finSaisie;
  if (debut === null || fin === null || marge === null || debut === fin || debut >= MINUTES_PAR_JOUR || fin > MINUTES_PAR_JOUR) return null;
  const fenetre: Fenetre = fin < debut ? "nuit" : "jour";
  const bornes = BORNES_FENETRE[fenetre];
  const placer = (minute: number) => (fenetre === "nuit" && minute <= bornes.debut ? minute + MINUTES_PAR_JOUR : minute);
  const [du, au] = [placer(debut), placer(fin)];
  if (du < bornes.debut || au > bornes.fin || du >= au) return null;
  const pause = repas && (repas.debut === null || repas.fin === null ? null : { debut: placer(repas.debut), fin: placer(repas.fin) });
  if (repas && (!pause || pause.debut <= du || pause.fin >= au || pause.debut >= pause.fin)) return null;

  const avant = Math.max(bornes.debut, du - marge);
  const apres = Math.min(bornes.fin, au + marge);
  const etapes: [number, TypePlage][] = [
    ...(fenetre === "nuit" ? [[bornes.debut, "neutralisee"] as [number, TypePlage]] : []),
    [avant, "interdite"],
    [du, "extremite"],
    ...(pause ? ([[pause.debut, "fixe"], [pause.fin, "repas"]] as [number, TypePlage][]) : []),
    [au, "fixe"],
    [apres, "extremite"],
    [bornes.fin, "interdite"],
  ];
  const plages: Plage[] = [];
  for (const [jusqua, type] of etapes) {
    const depuis = plages.at(-1)?.fin ?? 0;
    if (jusqua > depuis) plages.push({ debut: depuis, fin: jusqua, type });
  }
  return plages;
}

export type ErreurPlages = "vide" | "trou" | "duree_nulle" | "pas_de_fixe";

/**
 * Vérifie le découpage : plages bout à bout de 00:00 à 24:00, ou au-delà jusqu'au lendemain (service
 * de nuit : la dernière plage peut finir après minuit, jusqu'à 48:00), chacune de durée positive,
 * et au moins une plage fixe (sinon le théorique serait nul). Renvoie l'erreur, ou null.
 */
export function verifierPlages(plages: Plage[]): ErreurPlages | null {
  if (plages.length === 0) return "vide";
  let attendu = 0;
  for (const plage of plages) {
    if (plage.debut !== attendu) return "trou";
    if (plage.fin <= plage.debut) return "duree_nulle";
    attendu = plage.fin;
  }
  if (attendu < MINUTES_PAR_JOUR || attendu > FIN_PROFIL_MAX_MINUTES) return "trou";
  return plages.some((plage) => plage.type === "fixe") ? null : "pas_de_fixe";
}

/** Temps que l'employé doit faire dans la journée : la somme des plages fixes. */
export function theoriqueMinutes(plages: Plage[]): number {
  return plages.filter((plage) => plage.type === "fixe").reduce((total, plage) => total + plage.fin - plage.debut, 0);
}

/** Durée de la plage repas (la plus longue s'il y en a plusieurs), 0 sans repas. */
export function dureeRepasMinutes(plages: Plage[]): number {
  return Math.max(0, ...plages.filter((plage) => plage.type === "repas").map((plage) => plage.fin - plage.debut));
}

/** Plage qui contient la minute donnée (0 à 1439, ou au-delà le lendemain d'un service de nuit). */
export function plageA(plages: Plage[], minute: number): Plage | null {
  return plages.find((plage) => minute >= plage.debut && minute < plage.fin) ?? null;
}

/** Arrivée (entrée, retour de pause) ou départ (sortie, départ en pause). */
export type Sens = "arrivee" | "depart";

/** Début de la prochaine plage fixe après `minute`, ou null. */
function prochainDebutFixe(plages: Plage[], minute: number): number | null {
  return plages.find((plage) => plage.type === "fixe" && plage.debut >= minute)?.debut ?? null;
}

/** Fin de la dernière plage fixe avant `minute`, ou null. */
function derniereFinFixe(plages: Plage[], minute: number): number | null {
  const avant = plages.filter((plage) => plage.type === "fixe" && plage.fin <= minute);
  return avant.length > 0 ? avant[avant.length - 1].fin : null;
}

/**
 * Point validé (heure retenue) : dans une plage fixe ou variable, l'heure réelle (11/12/2026,
 * demande du responsable) ; ailleurs (extrémité, repas, retard toléré, neutralisée), la borne de la
 * plage fixe voisine. Arrivée à 07:30 (extrémité) → 08:00 ; retour de repas à 13:30 → 14:00 ;
 * départ à 19:00 → 18:00. Une extrémité avec une heure validée la retient (16/12/2026, demande
 * du responsable). Null dans une plage interdite ou sans plage fixe voisine.
 */
export function pointValide(plages: Plage[], minute: number, sens: Sens): number | null {
  const plage = plageDuPointage(plages, minute, sens);
  if (!plage || plage.type === "interdite") return null;
  if (plage.type === "fixe" || plage.type === "variable") return minute;
  if (plage.type === "extremite" && plage.heureValidee != null) return plage.heureValidee;
  const proche = sens === "arrivee" ? prochainDebutFixe(plages, minute) : derniereFinFixe(plages, minute);
  return proche ?? (sens === "arrivee" ? derniereFinFixe(plages, minute) : prochainDebutFixe(plages, minute));
}

/**
 * Plage d'un pointage. Un départ ferme la plage qu'il termine : partir à 19:00 pile, c'est
 * quitter la plage 18:00-19:00, pas entrer dans la plage interdite qui commence à 19:00.
 */
export function plageDuPointage(plages: Plage[], minute: number, sens: Sens): Plage | null {
  return plageA(plages, sens === "depart" ? minute - 1 : minute);
}
