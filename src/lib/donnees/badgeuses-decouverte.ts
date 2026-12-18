import "server-only";

import { count, eq } from "drizzle-orm";
import { BADGEUSES_A_AUTORISER_MAX, MARQUES_BADGEUSES, type MarqueBadgeuse } from "@/lib/constantes";
import { estNumeroSerie } from "@/lib/metier/badgeuses/adms";
import type { EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import { obtenirBase } from "./base";
import { badgeuses } from "./schema";

const estMarqueRelevee = (marque: string): marque is MarqueBadgeuse => (MARQUES_BADGEUSES as readonly string[]).includes(marque);

/**
 * Badgeuses trouvées sur le réseau (recherche manuelle ou automatique du service des pointages),
 * reconnues par leur numéro de série :
 * - inconnue : ajoutée « À autoriser », sans aucun droit (même limite que les appels ADMS) ;
 * - connue dont l'adresse IP a changé (box, DHCP) : nouvelle adresse notée, rien d'autre ne change.
 * Rien n'est saisi à la main.
 */
export async function enregistrerBadgeusesTrouvees(trouvees: readonly EtatBadgeuse[]): Promise<{ ajoutees: number; deplacees: number }> {
  const base = obtenirBase();
  const maintenant = new Date();
  let ajoutees = 0;
  let deplacees = 0;
  for (const trouvee of trouvees) {
    const { numeroSerie } = trouvee;
    // Seules les marques relevées par PS Time entrent au tableau (les autres restent dans la recherche).
    if (trouvee.statut !== "en_ligne" || !estMarqueRelevee(trouvee.marque) || !estNumeroSerie(numeroSerie)) continue;
    const marque = trouvee.marque;
    const [connue] = await base.select({ id: badgeuses.id, adresse: badgeuses.adresse }).from(badgeuses).where(eq(badgeuses.numeroSerie, numeroSerie)).limit(1);
    if (connue) {
      if (connue.adresse === trouvee.adresse) continue;
      await base.update(badgeuses).set({ adresse: trouvee.adresse, dernierContactLe: maintenant }).where(eq(badgeuses.id, connue.id));
      deplacees += 1;
      continue;
    }
    const [{ total }] = await base.select({ total: count() }).from(badgeuses).where(eq(badgeuses.estAutorisee, false));
    if (total >= BADGEUSES_A_AUTORISER_MAX) break;
    const creees = await base
      .insert(badgeuses)
      .values({ numeroSerie, marque, adresse: trouvee.adresse, modele: trouvee.nom, version: trouvee.version, dernierContactLe: maintenant })
      .onConflictDoNothing({ target: badgeuses.numeroSerie })
      .returning({ id: badgeuses.id });
    ajoutees += creees.length;
  }
  return { ajoutees, deplacees };
}

/** Une badgeuse relue avec succès est « En ligne » dans la page Badgeuses, même si elle n'appelle jamais. */
export async function noterContactBadgeuse(id: string): Promise<void> {
  await obtenirBase().update(badgeuses).set({ dernierContactLe: new Date() }).where(eq(badgeuses.id, id));
}

/** L'appareil refuse ses identifiants : signalé dans la page Badgeuses jusqu'à leur changement. */
export async function noterIdentifiantsRefuses(id: string): Promise<void> {
  await obtenirBase().update(badgeuses).set({ identifiantsRefusesLe: new Date() }).where(eq(badgeuses.id, id));
}
