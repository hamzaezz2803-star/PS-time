import "server-only";

import { and, asc, eq, isNull, lt, ne, or, sql } from "drizzle-orm";
import { DELAI_BADGEUSE_EN_LIGNE_MS, PERIODE_LECTURE_BADGEUSE_MS } from "@/lib/constantes";
import { estEnLigne } from "@/lib/metier/badgeuses/adms";
import { commandesLecture, rapprocherNumeros, type FinLecture, type IdentifiantLu } from "@/lib/metier/badgeuses/identifiants";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { Resultat } from "@/types";
import { obtenirBase } from "./base";
import { badgeuses, employes, identifiantsBadgeuses } from "./schema";

const textes = TEXTES_PERSONNES.acces.enrolement;

/** Demande de lecture à remettre à la badgeuse : une fois par période, ou dès qu'elle est redemandée. */
export async function commandesLectureAEnvoyer(badgeuseId: string): Promise<string[]> {
  const maintenant = new Date();
  const limite = new Date(maintenant.getTime() - PERIODE_LECTURE_BADGEUSE_MS);
  const aLire = await obtenirBase()
    .update(badgeuses)
    .set({ lectureEnvoyeeLe: maintenant })
    .where(and(eq(badgeuses.id, badgeuseId), or(isNull(badgeuses.lectureEnvoyeeLe), lt(badgeuses.lectureEnvoyeeLe, limite))))
    .returning({ id: badgeuses.id });
  return aLire.length > 0 ? commandesLecture() : [];
}

/** Note les badges et empreintes présents ; un numéro d'aucun employé est ignoré. */
export async function noterIdentifiants(badgeuseId: string, lus: readonly IdentifiantLu[]): Promise<void> {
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

/** Fin d'une lecture : ce que la badgeuse n'a pas renvoyé n'y est plus. */
export async function terminerLecture(badgeuseId: string, parties: readonly FinLecture[]): Promise<void> {
  if (parties.length === 0) return;
  await obtenirBase().transaction(async (transaction) => {
    const [badgeuse] = await transaction.select({ envoyeeLe: badgeuses.lectureEnvoyeeLe }).from(badgeuses).where(eq(badgeuses.id, badgeuseId)).for("update");
    if (!badgeuse?.envoyeeLe) return;
    for (const { partie, nombre } of parties) {
      const memePartie = partie === "badges" ? eq(identifiantsBadgeuses.element, "badge") : ne(identifiantsBadgeuses.element, "badge");
      await transaction.delete(identifiantsBadgeuses).where(and(eq(identifiantsBadgeuses.badgeuseId, badgeuseId), memePartie, lt(identifiantsBadgeuses.vuLe, badgeuse.envoyeeLe)));
      await transaction.update(badgeuses).set(partie === "badges" ? { nombrePersonnes: nombre } : { nombreEmpreintes: nombre }).where(eq(badgeuses.id, badgeuseId));
    }
    // Les empreintes sont lues en dernier : sans elles, rien ne peut être dit absent.
    if (parties.some(({ partie }) => partie === "empreintes")) await transaction.update(badgeuses).set({ lectureTermineeLe: new Date() }).where(eq(badgeuses.id, badgeuseId));
  });
}

/** Fait relire une badgeuse autorisée à son prochain appel (quelques secondes). */
export async function demanderLecture(badgeuseId: string): Promise<Resultat<null>> {
  const base = obtenirBase();
  const [badgeuse] = await base.select().from(badgeuses).where(eq(badgeuses.id, badgeuseId)).limit(1);
  if (!badgeuse?.estAutorisee || !estEnLigne(badgeuse.dernierContactLe, new Date(), DELAI_BADGEUSE_EN_LIGNE_MS)) return { ok: false, erreur: textes.horsLigne };
  await base.update(badgeuses).set({ lectureEnvoyeeLe: sql`NULL` }).where(eq(badgeuses.id, badgeuseId));
  return { ok: true, donnees: null };
}

/** Éléments d'un employé présents sur chaque badgeuse. */
export async function elementsDeLEmploye(employeId: string): Promise<{ badgeuseId: string; element: string }[]> {
  return obtenirBase()
    .select({ badgeuseId: identifiantsBadgeuses.badgeuseId, element: identifiantsBadgeuses.element })
    .from(identifiantsBadgeuses)
    .where(eq(identifiantsBadgeuses.employeId, employeId));
}
