/**
 * Planning d'un employé pour un jour. Un profil posé sur la journée depuis le Planning passe
 * devant tout. Sinon, s'il a l'horaire dynamique et qu'une règle reconnaît son
 * premier pointage, c'est le profil de cette règle. Sinon : affectation (la sienne avant celle
 * de son groupe), puis rotation, puis profil horaire du jour ou repos. Fonctions pures.
 */
import type { ProfilHoraire, Rotation } from "../../types/index.ts";
import { clePremierPointage, plageReconnue, type PlageDynamique } from "./horaire-dynamique.ts";
import { jourPrecedent } from "./dates.ts";
import { MINUTES_PAR_JOUR, numeroJourRotation } from "./programme.ts";

export type AffectationPlanning = {
  rotationId: string;
  groupeId: string | null;
  employeId: string | null;
  dateDebut: string;
  dateFin: string | null;
};

/** Horaire dynamique : plages des règles actives, règle de chaque employé concerné et son premier pointage (minute locale). */
export type DonneesHoraireDynamique = {
  plages: PlageDynamique[];
  /** Règle donnée à chaque employé (employé vers règle). */
  reglesEmployes: ReadonlyMap<string, string>;
  /** Clé `clePremierPointage(employeId, jour)`. */
  premiersPointages: Map<string, number>;
};

/** Tout ce qu'il faut pour connaître le planning des employés concernés. */
export type DonneesPlanning = {
  affectations: AffectationPlanning[];
  rotations: Map<string, Rotation>;
  profils: Map<string, ProfilHoraire>;
  horaireDynamique?: DonneesHoraireDynamique;
  /** Jours fériés de l'installation (AAAA-MM-JJ vers leur nom). */
  feries?: ReadonlyMap<string, string>;
  /** Profils posés sur une journée depuis le Planning, clé `cleProfilJour(employeId, jour)`. */
  profilsJours?: ReadonlyMap<string, ProfilPoseSurJour>;
};

/** Profil posé sur une journée : `id` de la ligne (pour le retirer) et profil appliqué. */
export type ProfilPoseSurJour = { id: string; profilId: string };

export const cleProfilJour = (employeId: string, jour: string) => `${employeId}|${jour}`;

export type PlanningDuJour =
  | { type: "aucun" }
  /** `ferie` : nom du jour férié qui en fait un repos (rotation absente si seul l'horaire dynamique s'applique). */
  /** `profilJour` : ligne du profil posé sur la journée depuis le Planning, s'il y en a un. */
  | { type: "repos"; rotation: Rotation | null; profil: ProfilHoraire | null; ferie?: string; profilJour?: string }
  /** `rotation` vaut null quand le profil vient de l'horaire dynamique ou est posé sur la journée. */
  | { type: "travail"; rotation: Rotation | null; profil: ProfilHoraire; profilJour?: string };

const couvre = (affectation: AffectationPlanning, jour: string) =>
  affectation.dateDebut <= jour && (affectation.dateFin === null || jour <= affectation.dateFin);

/** Affectation qui s'applique ce jour-là : celle de l'employé passe avant celle de son groupe. */
export function affectationDuJour(
  employe: { id: string; groupeId: string | null },
  jour: string,
  affectations: AffectationPlanning[],
): AffectationPlanning | null {
  const individuelle = affectations.find((a) => a.employeId === employe.id && couvre(a, jour));
  if (individuelle) return individuelle;
  if (!employe.groupeId) return null;
  return affectations.find((a) => a.groupeId === employe.groupeId && couvre(a, jour)) ?? null;
}

/** Profil reconnu par l'horaire dynamique pour cet employé ce jour-là, ou null. */
export function profilDynamique(employeId: string, jour: string, donnees: DonneesPlanning): ProfilHoraire | null {
  const dynamique = donnees.horaireDynamique;
  const premier = dynamique?.premiersPointages.get(clePremierPointage(employeId, jour));
  const regleId = dynamique?.reglesEmployes.get(employeId);
  if (!dynamique || premier === undefined || regleId === undefined) return null;
  const plage = plageReconnue(dynamique.plages, regleId, jour, premier);
  const profil = plage ? donnees.profils.get(plage.profilId) : undefined;
  return profil?.type === "travail" ? profil : null;
}

/**
 * Ce que prévoit le planning de l'employé pour ce jour : travail (profil), repos, ou rien. Un profil
 * posé sur la journée depuis le Planning passe devant tout, jour férié compris (décision du
 * 11/12/2026). Sinon, un jour férié est un repos pour tout employé qui a un planning ce jour-là.
 */
export function planningDuJour(employe: { id: string; groupeId: string | null }, jour: string, donnees: DonneesPlanning): PlanningDuJour {
  const pose = donnees.profilsJours?.get(cleProfilJour(employe.id, jour));
  const profilPose = pose ? donnees.profils.get(pose.profilId) : undefined;
  if (pose && profilPose) {
    return profilPose.type === "travail" ? { type: "travail", rotation: null, profil: profilPose, profilJour: pose.id } : { type: "repos", rotation: null, profil: profilPose, profilJour: pose.id };
  }
  const dynamique = profilDynamique(employe.id, jour, donnees);
  const affectation = affectationDuJour(employe, jour, donnees.affectations);
  const rotation = affectation ? donnees.rotations.get(affectation.rotationId) : undefined;
  const ferie = donnees.feries?.get(jour);
  if (ferie && (dynamique || rotation)) return { type: "repos", rotation: rotation ?? null, profil: null, ferie };
  if (dynamique) return { type: "travail", rotation: null, profil: dynamique };
  if (!affectation || !rotation) return { type: "aucun" };

  const numero = numeroJourRotation(rotation, affectation.dateDebut, jour);
  const profilId = numero === null ? undefined : rotation.jours[numero];
  const profil = profilId ? donnees.profils.get(profilId) : undefined;
  if (profil?.type === "travail") return { type: "travail", rotation, profil };
  return { type: "repos", rotation, profil: profil ?? null };
}

/** Fin du service prévu ce jour-là (minutes depuis minuit) : au-delà de 24:00 pour un service de nuit. */
export function finDuService(planning: PlanningDuJour): number {
  if (planning.type !== "travail") return MINUTES_PAR_JOUR;
  return Math.max(MINUTES_PAR_JOUR, planning.profil.plages.at(-1)?.fin ?? MINUTES_PAR_JOUR);
}

/**
 * Jour de service d'un pointage (jour et minute à Casablanca) : un pointage fait après minuit, avant
 * la fin du service de nuit de la veille, appartient à la veille (minute comptée au-delà de 24:00,
 * ex. 02:00 = 26:00). Sinon, le jour du calendrier.
 */
export function jourDeService(
  employe: { id: string; groupeId: string | null },
  local: { jour: string; minutes: number },
  donnees: DonneesPlanning,
): { jour: string; minutes: number } {
  const veille = jourPrecedent(local.jour);
  const debordement = finDuService(planningDuJour(employe, veille, donnees)) - MINUTES_PAR_JOUR;
  return local.minutes < debordement ? { jour: veille, minutes: local.minutes + MINUTES_PAR_JOUR } : local;
}
