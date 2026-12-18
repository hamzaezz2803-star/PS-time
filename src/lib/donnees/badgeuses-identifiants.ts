import "server-only";

import { and, asc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { DELAI_BADGEUSE_EN_LIGNE_MS, PERIODE_LECTURE_BADGEUSE_MS } from "@/lib/constantes";
import { estEnLigne } from "@/lib/metier/badgeuses/adms";
import { identifiantsDesPersonnes } from "@/lib/metier/badgeuses/hikvision";
import { rapprocherNumeros, type IdentifiantLu } from "@/lib/metier/badgeuses/identifiants";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { Resultat } from "@/types";
import { obtenirBase } from "./base";
import { noterContactBadgeuse, noterIdentifiantsRefuses } from "./badgeuses-decouverte";
import { listerPersonnesHikvision } from "./badgeuses-hikvision";
import { dechiffrerMotDePasseAppareil } from "./badgeuses-identifiants-appareil";
import { ErreurBadgeuse } from "./badgeuses-liaison";
import { badgeuses, employes, identifiantsBadgeuses } from "./schema";

const textes = TEXTES_PERSONNES.acces.enrolement;

/** Début d'une lecture s'il est temps (une fois par période, ou dès qu'elle est redemandée), sinon null. */
export async function reclamerLecture(badgeuseId: string): Promise<Date | null> {
  const maintenant = new Date();
  const limite = new Date(maintenant.getTime() - PERIODE_LECTURE_BADGEUSE_MS);
  const aLire = await obtenirBase()
    .update(badgeuses)
    .set({ lectureEnvoyeeLe: maintenant })
    .where(and(eq(badgeuses.id, badgeuseId), or(isNull(badgeuses.lectureEnvoyeeLe), lt(badgeuses.lectureEnvoyeeLe, limite))))
    .returning({ id: badgeuses.id });
  return aLire.length > 0 ? maintenant : null;
}

/** Note les badges et empreintes présents ; un numéro d'aucun employé est ignoré. */
async function noterIdentifiants(badgeuseId: string, lus: readonly IdentifiantLu[]): Promise<void> {
  if (lus.length === 0) return;
  const base = obtenirBase();
  const employeDuNumero = rapprocherNumeros(await base.select({ id: employes.id, numeroBadge: employes.numeroBadge }).from(employes).orderBy(asc(employes.id)));
  const vuLe = new Date();
  const lignes = new Map<string, typeof identifiantsBadgeuses.$inferInsert>();
  for (const { numero, element } of lus) {
    const employeId = employeDuNumero(numero);
    if (employeId) lignes.set(`${employeId} ${element}`, { badgeuseId, employeId, element, vuLe });
  }
  if (lignes.size === 0) return;
  await base
    .insert(identifiantsBadgeuses)
    .values([...lignes.values()])
    .onConflictDoUpdate({ target: [identifiantsBadgeuses.badgeuseId, identifiantsBadgeuses.employeId, identifiantsBadgeuses.element], set: { vuLe } });
}

/** Enregistre une lecture complète : ce que la badgeuse n'a pas renvoyé n'y est plus. */
export async function enregistrerLecture(badgeuseId: string, debut: Date, lus: readonly IdentifiantLu[], nombres: { personnes: number; empreintes: number }): Promise<void> {
  await noterIdentifiants(badgeuseId, lus);
  await obtenirBase().transaction(async (transaction) => {
    await transaction.delete(identifiantsBadgeuses).where(and(eq(identifiantsBadgeuses.badgeuseId, badgeuseId), lt(identifiantsBadgeuses.vuLe, debut)));
    await transaction
      .update(badgeuses)
      .set({ nombrePersonnes: nombres.personnes, nombreEmpreintes: nombres.empreintes, lectureTermineeLe: new Date() })
      .where(eq(badgeuses.id, badgeuseId));
  });
}

/** Fait relire une badgeuse autorisée à son prochain appel (quelques secondes). */
export async function demanderLecture(badgeuseId: string): Promise<Resultat<"demandee" | "faite">> {
  const base = obtenirBase();
  const [badgeuse] = await base.select().from(badgeuses).where(eq(badgeuses.id, badgeuseId)).limit(1);
  // Hikvision : PS Time la lit lui-même, tout de suite (elle ne vient rien chercher).
  if (badgeuse?.estAutorisee && badgeuse.marque === "hikvision") return relireHikvision(badgeuse);
  if (!badgeuse?.estAutorisee || !estEnLigne(badgeuse.dernierContactLe, new Date(), DELAI_BADGEUSE_EN_LIGNE_MS)) return { ok: false, erreur: textes.horsLigne };
  await base.update(badgeuses).set({ lectureEnvoyeeLe: sql`NULL` }).where(eq(badgeuses.id, badgeuseId));
  return { ok: true, donnees: "demandee" };
}

/**
 * Relecture d'une Hikvision : liste des personnes avec leurs nombres de cartes, d'empreintes et de
 * visages (jamais les données elles-mêmes), enregistrée comme une lecture complète.
 */
async function relireHikvision(badgeuse: typeof badgeuses.$inferSelect): Promise<Resultat<"faite">> {
  const { envoi } = TEXTES_APPAREILS.connues;
  const motDePasse = badgeuse.motDePasseChiffre ? dechiffrerMotDePasseAppareil(badgeuse.motDePasseChiffre) : null;
  if (!badgeuse.identifiantAppareil || motDePasse === null) return { ok: false, erreur: envoi.identifiantsManquants };
  if (badgeuse.identifiantsRefusesLe) return { ok: false, erreur: envoi.identifiantsRefuses };
  const debut = new Date();
  await obtenirBase().update(badgeuses).set({ lectureEnvoyeeLe: debut }).where(eq(badgeuses.id, badgeuse.id));
  let personnes;
  try {
    personnes = await listerPersonnesHikvision(badgeuse.adresse, { utilisateur: badgeuse.identifiantAppareil, motDePasse });
  } catch (erreur) {
    if (!(erreur instanceof ErreurBadgeuse)) throw erreur;
    if (erreur.raison === "identifiants_refuses") await noterIdentifiantsRefuses(badgeuse.id);
    return { ok: false, erreur: erreur.raison === "identifiants_refuses" ? envoi.identifiantsRefuses : envoi.injoignable };
  }
  await noterContactBadgeuse(badgeuse.id);
  const empreintes = personnes.reduce((total, personne) => total + (personne.empreintes ?? 0), 0);
  await enregistrerLecture(badgeuse.id, debut, identifiantsDesPersonnes(personnes), { personnes: personnes.length, empreintes });
  return { ok: true, donnees: "faite" };
}

/** Éléments d'un employé présents sur chaque badgeuse. */
export async function elementsDeLEmploye(employeId: string): Promise<{ badgeuseId: string; element: string }[]> {
  return obtenirBase()
    .select({ badgeuseId: identifiantsBadgeuses.badgeuseId, element: identifiantsBadgeuses.element })
    .from(identifiantsBadgeuses)
    .where(eq(identifiantsBadgeuses.employeId, employeId));
}

/** Un badge ou un doigt vient de changer sur l'appareil : relu au prochain appel. */
export async function signalerChangement(badgeuseId: string): Promise<void> {
  await obtenirBase().update(badgeuses).set({ lectureEnvoyeeLe: null }).where(eq(badgeuses.id, badgeuseId));
}
