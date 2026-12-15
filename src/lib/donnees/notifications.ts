import "server-only";

import { and, count, desc, eq, gt, inArray, isNull, lt, ne, or, type SQL } from "drizzle-orm";
import {
  CONSERVATION_NOTIFICATIONS_JOURS,
  LONGUEUR_MAX_LIBELLE_NOTIFICATION,
  NOTIFICATIONS_AFFICHEES_MAX,
  NOTIFICATIONS_NON_LUES_MAX,
} from "@/lib/constantes";
import {
  MODULE_DE_L_OBJET,
  estActionNotification,
  estObjetNotification,
  type ActionNotification,
  type ObjetNotification,
} from "@/lib/metier/notifications";
import type { Notification } from "@/types";
import { obtenirBase } from "./base";
import { notifications, utilisateurs } from "./schema";

const MILLISECONDES_PAR_JOUR = 86_400_000;

export type NouvelleNotification = {
  objet: ObjetNotification;
  action: ActionNotification;
  libelle: string | null;
  lien: string | null;
  /** `id` null : employé sans compte connecté (passage sur une badgeuse). */
  auteur: { id: string | null; nom: string };
  /** Comptes à qui elle s'adresse personnellement ; absent : visible selon les pages de chacun. */
  destinataires?: readonly string[];
};

/** Enregistre une action, et retire au passage les notifications trop anciennes. */
export async function enregistrerNotification(nouvelle: NouvelleNotification): Promise<void> {
  const base = obtenirBase();
  const valeurs = {
    module: MODULE_DE_L_OBJET[nouvelle.objet],
    action: nouvelle.action,
    objet: nouvelle.objet,
    libelle: nouvelle.libelle?.slice(0, LONGUEUR_MAX_LIBELLE_NOTIFICATION) ?? null,
    lien: nouvelle.lien,
    auteurId: nouvelle.auteur.id,
    auteurNom: nouvelle.auteur.nom,
  };
  await base.insert(notifications).values(nouvelle.destinataires ? nouvelle.destinataires.map((destinataireId) => ({ ...valeurs, destinataireId })) : [valeurs]);
  const limite = new Date(Date.now() - CONSERVATION_NOTIFICATIONS_JOURS * MILLISECONDES_PAR_JOUR);
  await base.delete(notifications).where(lt(notifications.creeLe, limite));
}

/** Notifications visibles : celles adressées à ce compte, et celles des objets qu'il a le droit de voir. */
const visibles = (utilisateurId: string, objets: ObjetNotification[]): SQL | undefined =>
  or(eq(notifications.destinataireId, utilisateurId), and(isNull(notifications.destinataireId), inArray(notifications.objet, objets)));

/** Dernières notifications visibles par le compte, de la plus récente à la plus ancienne. */
export async function listerNotifications(utilisateurId: string, objets: ObjetNotification[]): Promise<Notification[]> {
  const lignes = await obtenirBase()
    .select({
      id: notifications.id,
      action: notifications.action,
      objet: notifications.objet,
      libelle: notifications.libelle,
      lien: notifications.lien,
      auteurId: notifications.auteurId,
      auteurNom: notifications.auteurNom,
      creeLe: notifications.creeLe,
    })
    .from(notifications)
    .where(visibles(utilisateurId, objets))
    .orderBy(desc(notifications.creeLe))
    .limit(NOTIFICATIONS_AFFICHEES_MAX);
  return lignes.flatMap(({ action, objet, ...reste }) =>
    estActionNotification(action) && estObjetNotification(objet) ? [{ ...reste, action, objet }] : [],
  );
}

/**
 * Nombre de notifications non lues : arrivées depuis la dernière ouverture, hors actions du compte
 * lui-même. Compté jusqu'à NOTIFICATIONS_NON_LUES_MAX + 1 seulement (« 99+ ») : sans cette limite,
 * un compte qui n'ouvre pas la cloche faisait compter toute la table toutes les 5 secondes.
 */
export async function compterNonLues(utilisateurId: string, objets: ObjetNotification[]): Promise<number> {
  const base = obtenirBase();
  const [compte] = await base.select({ luesLe: utilisateurs.notificationsLuesLe }).from(utilisateurs).where(eq(utilisateurs.id, utilisateurId)).limit(1);
  const depuis = compte?.luesLe ? gt(notifications.creeLe, compte.luesLe) : undefined;
  const premieres = base
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(visibles(utilisateurId, objets), depuis, or(isNull(notifications.auteurId), ne(notifications.auteurId, utilisateurId))))
    .orderBy(desc(notifications.creeLe))
    .limit(NOTIFICATIONS_NON_LUES_MAX + 1)
    .as("premieres");
  const [resultat] = await base.select({ total: count() }).from(premieres);
  return resultat?.total ?? 0;
}

/** Toutes les notifications actuelles deviennent lues pour ce compte. */
export async function marquerNotificationsLues(utilisateurId: string): Promise<void> {
  await obtenirBase().update(utilisateurs).set({ notificationsLuesLe: new Date() }).where(eq(utilisateurs.id, utilisateurId));
}
