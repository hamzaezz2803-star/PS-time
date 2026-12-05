import "server-only";

import { CHEMIN_DETAIL_JOUR, FUSEAU_HORAIRE } from "@/lib/constantes";
import type { PointageBadgeuse } from "@/lib/donnees/badgeuses-adms";
import { enregistrerHistorique, type NouvelleEntreeHistorique } from "@/lib/donnees/historique";
import { enregistrerNotification } from "@/lib/donnees/notifications";
import { formaterHeure } from "@/lib/formats";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { TEXTES_NOTIFICATIONS } from "@/lib/textes/notifications";

// Sans session ni Next.js : utilisable aussi par le service de synchronisation des pointages.

export const journaliserEchec = (quoi: string, erreur: unknown) =>
  console.error(`Échec de l'enregistrement ${quoi}`, { type: erreur instanceof Error ? erreur.name : "inconnu" });

/** Note une ligne d'historique ; un échec est journalisé mais n'annule jamais l'action. */
export async function enregistrerTrace(entree: NouvelleEntreeHistorique): Promise<void> {
  try {
    await enregistrerHistorique(entree);
  } catch (erreur) {
    journaliserEchec("d'une ligne d'historique", erreur);
  }
}

/**
 * Notification et historique de chaque pointage venu d'une badgeuse : l'auteur est l'employé (sans
 * session), le lien mène à son Détail jour. Un échec n'annule jamais le pointage.
 */
export async function notifierPointagesBadgeuse(modele: string | null, crees: readonly PointageBadgeuse[]): Promise<void> {
  for (const pointage of crees) {
    const entree = {
      objet: "pointage_badgeuse",
      action: "creation",
      libelle: TEXTES_NOTIFICATIONS.libellePointageBadgeuse(TEXTES_EXCEPTIONS.pointages.etats[pointage.etat], formaterHeure(pointage.horodatage), pointage.moyen && TEXTES_DETAIL_JOUR.pointages.moyens[pointage.moyen], modele),
      lien: `${CHEMIN_DETAIL_JOUR}?employe=${pointage.employeId}&date=${jourDansFuseau(pointage.horodatage, FUSEAU_HORAIRE)}`,
    } as const;
    await Promise.all([
      enregistrerNotification({ ...entree, auteur: { id: null, nom: pointage.nom } }).catch((erreur: unknown) => journaliserEchec("d'une notification", erreur)),
      enregistrerTrace({ ...entree, auteur: { id: null, nom: pointage.nom, identifiant: null } }),
    ]);
  }
}
