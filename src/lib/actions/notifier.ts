import "server-only";

import { CHEMIN_DETAIL_JOUR, FUSEAU_HORAIRE } from "@/lib/constantes";
import type { PointageBadgeuse } from "@/lib/donnees/badgeuses-adms";
import { enregistrerHistorique, type NouvelleEntreeHistorique } from "@/lib/donnees/historique";
import { enregistrerNotification } from "@/lib/donnees/notifications";
import { obtenirUtilisateurConnecte } from "@/lib/donnees/session";
import { formaterHeure } from "@/lib/formats";
import { jourDansFuseau } from "@/lib/metier/dates";
import type { ActionHistorique, ObjetHistorique } from "@/lib/metier/historique";
import type { ActionNotification, ObjetNotification } from "@/lib/metier/notifications";
import { TEXTES_DETAIL_JOUR } from "@/lib/textes/detail-jour";
import { TEXTES_EXCEPTIONS } from "@/lib/textes/exceptions";
import { TEXTES_NOTIFICATIONS } from "@/lib/textes/notifications";

const journaliserEchec = (quoi: string, erreur: unknown) =>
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
 * Trace dans l'historique une action qui n'a pas de notification (export...), auteur lu dans
 * la session. À appeler après l'action réussie.
 */
export async function tracer(action: ActionHistorique, objet: ObjetHistorique, libelle: string | null, lien: string | null = null): Promise<void> {
  try {
    const auteur = await obtenirUtilisateurConnecte();
    await enregistrerTrace({ action, objet, libelle, lien, auteur: { id: auteur.id, nom: auteur.nom, identifiant: auteur.identifiant } });
  } catch (erreur) {
    journaliserEchec("d'une ligne d'historique", erreur);
  }
}

/**
 * Note une action réussie dans les notifications et dans l'historique (auteur lu dans la session).
 * À appeler après l'enregistrement : un échec ici est journalisé mais n'annule jamais l'action.
 */
export async function notifier(objet: ObjetNotification, action: ActionNotification, libelle: string | null, lien: string | null = null): Promise<void> {
  try {
    const auteur = await obtenirUtilisateurConnecte();
    await Promise.all([
      enregistrerNotification({ objet, action, libelle, lien, auteur: { id: auteur.id, nom: auteur.nom } }).catch((erreur: unknown) =>
        journaliserEchec("d'une notification", erreur),
      ),
      enregistrerTrace({ action, objet, libelle, lien, auteur: { id: auteur.id, nom: auteur.nom, identifiant: auteur.identifiant } }),
    ]);
  } catch (erreur) {
    // redirect() de la session lève une erreur spéciale : elle n'arrive pas ici, l'action a déjà vérifié la session.
    journaliserEchec("d'une notification", erreur);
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
