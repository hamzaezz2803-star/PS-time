"use server";

import { compterNonLues, listerNotifications, marquerNotificationsLues } from "@/lib/donnees/notifications";
import { obtenirUtilisateurActif } from "@/lib/donnees/session";
import { objetsNotifications } from "@/lib/metier/notifications";
import type { Notification, Resultat } from "@/types";

export type EtatNotifications = { notifications: Notification[]; nonLues: number; idConnecte: string };

/** Notifications adressées au compte connecté (employé compris) ou de ses pages, droits relus à chaque appel, et nombre de non lues. */
export async function lireNotifications(): Promise<Resultat<EtatNotifications>> {
  const utilisateur = await obtenirUtilisateurActif();
  const objets = objetsNotifications(utilisateur);
  try {
    const [notifications, nonLues] = await Promise.all([listerNotifications(utilisateur.id, objets), compterNonLues(utilisateur.id, objets)]);
    return { ok: true, donnees: { notifications, nonLues, idConnecte: utilisateur.id } };
  } catch (erreur) {
    console.error("Échec de la lecture des notifications", { type: erreur instanceof Error ? erreur.name : "inconnu" });
    return { ok: false, erreur: "lecture" };
  }
}

/** À l'ouverture de la cloche : tout ce qui est affiché devient lu pour ce compte. */
export async function marquerLues(): Promise<void> {
  const utilisateur = await obtenirUtilisateurActif();
  try {
    await marquerNotificationsLues(utilisateur.id);
  } catch (erreur) {
    console.error("Échec du marquage des notifications", { type: erreur instanceof Error ? erreur.name : "inconnu" });
  }
}
