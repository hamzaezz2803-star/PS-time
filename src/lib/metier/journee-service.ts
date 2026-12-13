/** Journée de service d'un employé (horaire prévu et pointages), telle que la lisent les compteurs, les statistiques et les états. */
import { horaireDuProfil, type JourService } from "./compteurs/variables.ts";
import { UN_JOUR_MILLISECONDES } from "../constantes.ts";
import { MINUTES_PAR_JOUR } from "./programme.ts";
import type { planningDuJour } from "./planning-jour.ts";
import type { EtatPointageEvalue } from "./statut-pointage.ts";

/** La fin prévue est-elle passée ? (au-delà de 24:00 : le lendemain, service de nuit) */
export function estFinie({ jour, horaire }: JourService, maintenant: { jour: string; minutes: number }): boolean {
  const ecartJours = Math.round((Date.parse(maintenant.jour) - Date.parse(jour)) / UN_JOUR_MILLISECONDES);
  return ecartJours * MINUTES_PAR_JOUR + maintenant.minutes >= (horaire?.finPrevue ?? 0);
}

type PointageDeService = { jour: string; minutes: number; etat: string };

/** `pointages` : ceux de l'employé, déjà rattachés à leur journée de service (`jourDeService`). */
export function journeeDeService(jour: string, prevu: ReturnType<typeof planningDuJour>, pointages: readonly PointageDeService[]): JourService {
  const duJour = pointages.filter((pointage) => pointage.jour === jour);
  return {
    jour,
    horaire: prevu.type === "travail" ? horaireDuProfil(prevu.profil) : null,
    profil: prevu.type === "travail" ? { code: prevu.profil.code, nom: prevu.profil.nom, estDynamique: prevu.rotation === null && !prevu.profilJour } : null,
    profilJour: prevu.type === "aucun" ? null : (prevu.profilJour ?? null),
    estSansPlanning: prevu.type === "aucun",
    ferie: prevu.type === "repos" ? (prevu.ferie ?? null) : null,
    pointages: duJour.map((pointage) => pointage.minutes),
    // La contrainte « check » de la base garantit un état connu.
    passages: duJour.map(({ minutes, etat }) => ({ minutes, etat: etat as EtatPointageEvalue })),
  };
}
