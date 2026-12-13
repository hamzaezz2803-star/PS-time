/**
 * Temps d'une journée à partir de ses pointages (13/12/2026, demande du responsable) :
 * - temps badgé : somme des présences réelles, pauses retirées ;
 * - temps validé : les mêmes présences aux heures validées (colonne « Validé » du Détail jour).
 * Une pause non pointée est retirée d'office (minimum du profil). Un pointage qui manque rend la
 * journée inconnue, jamais devinée. Fonctions pures, testées dans temps.test.ts.
 */
import { pointValide, type Plage, type Sens } from "../profil-horaire.ts";
import type { EtatPointageEvalue } from "../statut-pointage.ts";

/** Un pointage de la journée : minute (au-delà de 1440 pour un service de nuit) et état. */
export type Passage = { minutes: number; etat: EtatPointageEvalue };
export type Presence = { debut: number; fin: number };

type TypePresence = "presence" | "mission" | "heures_sup";

const ROLE: Record<EtatPointageEvalue, { type: TypePresence; sens: Sens }> = {
  entree: { type: "presence", sens: "arrivee" },
  fin_pause: { type: "presence", sens: "arrivee" },
  sortie: { type: "presence", sens: "depart" },
  debut_pause: { type: "presence", sens: "depart" },
  debut_mission: { type: "mission", sens: "arrivee" },
  fin_mission: { type: "mission", sens: "depart" },
  debut_heures_sup: { type: "heures_sup", sens: "arrivee" },
  fin_heures_sup: { type: "heures_sup", sens: "depart" },
};

const croissant = (a: { minutes: number }, b: { minutes: number }) => a.minutes - b.minutes;

/** Pointages sans état connu : arrivée et départ en alternance. */
export const passagesAlternes = (pointages: readonly number[]): Passage[] =>
  [...pointages].sort((a, b) => a - b).map((minutes, rang) => ({ minutes, etat: rang % 2 === 0 ? "entree" : "sortie" }));

/** Présences d'un même type ; null si un pointage manque (deux arrivées de suite, départ seul...). */
function apparier(passages: readonly Passage[], type: TypePresence): Presence[] | null {
  const presences: Presence[] = [];
  let debut: number | null = null;
  for (const { minutes, etat } of passages) {
    if (ROLE[etat].type !== type) continue;
    const estArrivee = ROLE[etat].sens === "arrivee";
    if (estArrivee !== (debut === null)) return null;
    if (debut === null) debut = minutes;
    else {
      presences.push({ debut, fin: minutes });
      debut = null;
    }
  }
  return debut === null ? presences : null;
}

/** Réunit les présences qui se touchent ou se croisent (mission pointée pendant la présence). */
function reunir(presences: readonly Presence[]): Presence[] {
  const reunies: Presence[] = [];
  for (const presence of [...presences].sort((a, b) => a.debut - b.debut)) {
    const derniere = reunies.at(-1);
    if (derniere && presence.debut <= derniere.fin) derniere.fin = Math.max(derniere.fin, presence.fin);
    else reunies.push({ ...presence });
  }
  return reunies;
}

/** Présences réelles de la journée ([] sans pointage), ou null s'il manque un pointage. */
export function presencesReelles(passages: readonly Passage[]): Presence[] | null {
  const tries = [...passages].sort(croissant);
  const parType = (["presence", "mission", "heures_sup"] as const).map((type) => apparier(tries, type));
  return parType.every((presences) => presences !== null) ? reunir(parType.flat() as Presence[]) : null;
}

/**
 * Présences aux heures validées : chaque arrivée et chaque départ est ramené à son point validé
 * (une heure en plage interdite, à la plage fixe voisine). Les heures sup. pointées à part n'y
 * entrent pas : elles demandent un accord. Null s'il manque un pointage.
 */
export function presencesValidees(passages: readonly Passage[], plages: Plage[]): Presence[] | null {
  const tries = [...passages].sort(croissant);
  const presence = apparier(tries, "presence");
  const mission = apparier(tries, "mission");
  if (!presence || !mission || !apparier(tries, "heures_sup")) return null;
  const fixes = plages.filter((plage) => plage.type === "fixe");
  const validees = presence.flatMap(({ debut, fin }) => {
    const du = pointValide(plages, debut, "arrivee") ?? fixes.find((plage) => plage.fin > debut)?.debut;
    const au = pointValide(plages, fin, "depart") ?? fixes.findLast((plage) => plage.debut < fin)?.fin;
    return du !== undefined && au !== undefined && au > du ? [{ debut: du, fin: au }] : [];
  });
  return reunir([...validees, ...mission]);
}

export const dureeTotale = (presences: readonly Presence[]) => presences.reduce((total, { debut, fin }) => total + fin - debut, 0);

/**
 * Pause à retirer en plus de celle qui a été pointée, quand l'employé est présent avant et après la
 * plage repas : complément jusqu'au minimum du profil (« complément déjeuner » de Gestor). Sans
 * minimum dans le profil, toute la plage repas si aucune pause n'a été pointée.
 */
export function pauseARetirer(presences: readonly Presence[], plages: readonly Plage[], repasMinimum: number | null): number {
  return plages.reduce((total, repas) => {
    if (repas.type !== "repas") return total;
    const estTraversee = (presences[0]?.debut ?? Infinity) < repas.debut && (presences.at(-1)?.fin ?? -Infinity) > repas.fin;
    if (!estTraversee) return total;
    const prise = presences.slice(1).reduce((somme, { debut }, rang) => {
      const depart = presences[rang].fin;
      return depart < repas.fin && debut > repas.debut ? somme + debut - depart : somme;
    }, 0);
    const duree = repas.fin - repas.debut;
    if (repasMinimum === null) return total + (prise === 0 ? duree : 0);
    return total + Math.max(0, Math.min(repasMinimum, duree) - prise);
  }, 0);
}

/** Durée des présences, pause d'office retirée ; null si elles sont inconnues. */
export const dureeNette = (presences: readonly Presence[] | null, plages: readonly Plage[], repasMinimum: number | null): number | null =>
  presences === null ? null : Math.max(0, dureeTotale(presences) - pauseARetirer(presences, plages, repasMinimum));

/** Minutes de présence entre deux heures de la journée. */
export const presenceEntre = (presences: readonly Presence[], de: number, a: number): number =>
  presences.reduce((total, { debut, fin }) => total + Math.max(0, Math.min(fin, a) - Math.max(debut, de)), 0);
