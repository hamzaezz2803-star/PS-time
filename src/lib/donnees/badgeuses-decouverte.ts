import "server-only";

import { and, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { BADGEUSES_A_AUTORISER_MAX, MARQUES_BADGEUSES, type MarqueBadgeuse } from "@/lib/constantes";
import { estNumeroSerie } from "@/lib/metier/badgeuses/adms";
import type { EtatBadgeuse } from "@/lib/metier/badgeuses/etat";
import { obtenirBase } from "./base";
import { lireHeureHikvision } from "./badgeuses-hikvision";
import { dechiffrerMotDePasseAppareil } from "./badgeuses-identifiants-appareil";
import { ErreurBadgeuse } from "./badgeuses-liaison";
import { badgeuses } from "./schema";

const estMarqueRelevee = (marque: string): marque is MarqueBadgeuse => (MARQUES_BADGEUSES as readonly string[]).includes(marque);

/**
 * Badgeuses trouvées sur le réseau (recherche manuelle ou automatique du service des pointages),
 * reconnues par leur numéro de série :
 * - inconnue : ajoutée « À autoriser », sans aucun droit (même limite que les appels ADMS) ;
 * - connue : contact noté (« En ligne »), et nouvelle adresse IP si elle a changé (box, DHCP).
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
      // Elle vient de répondre : « En ligne », même à la même adresse.
      await base.update(badgeuses).set({ adresse: trouvee.adresse, dernierContactLe: maintenant }).where(eq(badgeuses.id, connue.id));
      if (connue.adresse !== trouvee.adresse) deplacees += 1;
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

/**
 * Heure des Hikvision déjà connues dont les identifiants sont enregistrés et pas refusés : écart
 * montré dans la recherche (« Heure à régler »). Un refus est noté : pas d'autre essai ensuite.
 */
export async function completerHeuresHikvision(trouvees: readonly EtatBadgeuse[]): Promise<EtatBadgeuse[]> {
  const series = trouvees.filter((etat) => etat.marque === "hikvision" && etat.numeroSerie).map((etat) => etat.numeroSerie as string);
  if (series.length === 0) return [...trouvees];
  const connues = await obtenirBase()
    .select({ id: badgeuses.id, numeroSerie: badgeuses.numeroSerie, identifiant: badgeuses.identifiantAppareil, motDePasseChiffre: badgeuses.motDePasseChiffre })
    .from(badgeuses)
    .where(and(inArray(badgeuses.numeroSerie, series), isNotNull(badgeuses.identifiantAppareil), isNull(badgeuses.identifiantsRefusesLe)));
  return Promise.all(
    trouvees.map(async (etat) => {
      const connue = connues.find((ligne) => ligne.numeroSerie === etat.numeroSerie);
      const motDePasse = connue?.motDePasseChiffre ? dechiffrerMotDePasseAppareil(connue.motDePasseChiffre) : null;
      if (!connue?.identifiant || motDePasse === null) return etat;
      try {
        return { ...etat, ecartSecondes: await lireHeureHikvision(etat.adresse, { utilisateur: connue.identifiant, motDePasse }) };
      } catch (erreur) {
        if (erreur instanceof ErreurBadgeuse && erreur.raison === "identifiants_refuses") await noterIdentifiantsRefuses(connue.id);
        return etat;
      }
    }),
  );
}
