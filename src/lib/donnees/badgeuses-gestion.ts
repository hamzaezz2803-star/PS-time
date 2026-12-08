import "server-only";

import { and, asc, count, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { DELAI_BADGEUSE_EN_LIGNE_MS, DELAI_CHANGEMENT_ADRESSE_MS, DELAI_ENROLEMENT_MS } from "@/lib/constantes";
import { estEnLigne } from "@/lib/metier/badgeuses/adms";
import { commandeAdresse, refusAdresse, statutAdresse } from "@/lib/metier/badgeuses/adresse";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { BadgeuseConnue, Resultat } from "@/types";
import { obtenirBase } from "./base";
import { reseauxDuServeur } from "./badgeuses";
import { avancementEnvois } from "./badgeuses-envois";
import { badgeuses, enrolementsBadgeuses, envoisBadgeuses, identifiantsBadgeuses } from "./schema";

const textes = TEXTES_APPAREILS.connues;

export const SANS_ADRESSE_DEMANDEE = { adresseDemandee: null, adresseDemandeeLe: null, adresseEnvoyeeLe: null, adresseCode: null };

/** De quoi nommer une badgeuse dans l'historique. */
type NomBadgeuse = { numeroSerie: string; modele: string | null };
const colonnesNom = { numeroSerie: badgeuses.numeroSerie, modele: badgeuses.modele };

/** Badgeuses qui ont déjà appelé le serveur, celles à autoriser d'abord. */
export async function listerBadgeusesConnues(): Promise<BadgeuseConnue[]> {
  const base = obtenirBase();
  const maintenant = new Date();
  const [lignes, envois, badges, doigts] = await Promise.all([
    base.select().from(badgeuses).orderBy(asc(badgeuses.estAutorisee), desc(badgeuses.dernierContactLe)).limit(200),
    avancementEnvois(),
    base.select({ id: identifiantsBadgeuses.badgeuseId, total: count() }).from(identifiantsBadgeuses).where(eq(identifiantsBadgeuses.element, "badge")).groupBy(identifiantsBadgeuses.badgeuseId),
    base
      .select({ id: enrolementsBadgeuses.badgeuseId, total: count() })
      .from(enrolementsBadgeuses)
      .where(and(isNull(enrolementsBadgeuses.code), gt(enrolementsBadgeuses.demandeLe, new Date(maintenant.getTime() - DELAI_ENROLEMENT_MS))))
      .groupBy(enrolementsBadgeuses.badgeuseId),
  ]);
  const nombre = (comptes: { id: string; total: number }[], id: string) => comptes.find((compte) => compte.id === id)?.total ?? 0;
  return lignes.map((ligne) => {
    const envoi = envois.get(ligne.id) ?? null;
    const changement =
      ligne.adresseDemandee && ligne.adresseDemandeeLe
        ? { adresse: ligne.adresseDemandee, statut: statutAdresse({ demandeeLe: ligne.adresseDemandeeLe, code: ligne.adresseCode }, maintenant, DELAI_CHANGEMENT_ADRESSE_MS) }
        : null;
    return {
      id: ligne.id,
      numeroSerie: ligne.numeroSerie,
      modele: ligne.modele,
      version: ligne.version,
      adresse: ligne.adresse,
      estAutorisee: ligne.estAutorisee,
      estEnLigne: estEnLigne(ligne.dernierContactLe, maintenant, DELAI_BADGEUSE_EN_LIGNE_MS),
      dernierContactLe: ligne.dernierContactLe.toISOString(),
      dernierPassageLe: ligne.dernierPassageLe?.toISOString() ?? null,
      badgeInconnu: ligne.badgeInconnu,
      badgeInconnuLe: ligne.badgeInconnuLe?.toISOString() ?? null,
      nombrePersonnes: ligne.nombrePersonnes,
      nombreEmpreintes: ligne.nombreEmpreintes,
      nombreBadges: ligne.lectureTermineeLe ? nombre(badges, ligne.id) : null,
      changementAdresse: changement,
      commandesEnAttente: (envoi?.enCours ?? 0) + nombre(doigts, ligne.id) + (changement?.statut === "en_attente" ? 1 : 0),
      envoi,
    };
  });
}

/** Autorise ou non une badgeuse ; null si elle n'existe plus. */
export async function changerAutorisationBadgeuse(id: string, estAutorisee: boolean): Promise<NomBadgeuse | null> {
  const [modifiee] = await obtenirBase().update(badgeuses).set({ estAutorisee }).where(eq(badgeuses.id, id)).returning(colonnesNom);
  return modifiee ?? null;
}

/** Retire des badgeuses ; les pointages déjà reçus restent. Une badgeuse qui rappelle revient « À autoriser ». */
export async function supprimerBadgeusesParId(ids: readonly string[]): Promise<NomBadgeuse[]> {
  return obtenirBase().delete(badgeuses).where(inArray(badgeuses.id, [...ids])).returning(colonnesNom);
}

/** Abandonne ce que les badgeuses n'ont pas encore traité : employés, doigts et changement d'adresse. */
export async function viderCommandes(ids: readonly string[]): Promise<void> {
  const cibles = [...ids];
  await obtenirBase().transaction(async (transaction) => {
    await transaction
      .delete(envoisBadgeuses)
      .where(and(inArray(envoisBadgeuses.badgeuseId, cibles), or(isNull(envoisBadgeuses.codeFiche), isNull(envoisBadgeuses.codePermission))));
    await transaction.delete(enrolementsBadgeuses).where(and(inArray(enrolementsBadgeuses.badgeuseId, cibles), isNull(enrolementsBadgeuses.code)));
    await transaction.update(badgeuses).set(SANS_ADRESSE_DEMANDEE).where(inArray(badgeuses.id, cibles));
  });
}

/** Demande une nouvelle adresse IP à une badgeuse autorisée et en ligne, qui vient la chercher. */
export async function demanderAdresse(id: string, adresse: string): Promise<Resultat<NomBadgeuse & { ancienne: string }>> {
  return obtenirBase().transaction(async (transaction) => {
    // Toutes verrouillées : deux badgeuses ne reçoivent jamais la même adresse.
    const toutes = await transaction.select().from(badgeuses).orderBy(asc(badgeuses.id)).for("update");
    const badgeuse = toutes.find((ligne) => ligne.id === id);
    if (!badgeuse) return { ok: false, erreur: textes.introuvable };
    if (!badgeuse.estAutorisee || !estEnLigne(badgeuse.dernierContactLe, new Date(), DELAI_BADGEUSE_EN_LIGNE_MS)) return { ok: false, erreur: textes.adresse.horsLigne };
    const autres = toutes.filter((ligne) => ligne.id !== id).flatMap((ligne) => [ligne.adresse, ligne.adresseDemandee ?? ligne.adresse]);
    const refus = refusAdresse(badgeuse.adresse, adresse, [...autres, ...reseauxDuServeur().map((reseau) => reseau.adresseServeur)]);
    if (refus) return { ok: false, erreur: textes.adresse.refus[refus] };
    await transaction
      .update(badgeuses)
      .set({ ...SANS_ADRESSE_DEMANDEE, adresseDemandee: adresse, adresseDemandeeLe: new Date() })
      .where(eq(badgeuses.id, id));
    return { ok: true, donnees: { numeroSerie: badgeuse.numeroSerie, modele: badgeuse.modele, ancienne: badgeuse.adresse } };
  });
}

/** Commande de changement d'adresse, remise une seule fois et jamais après son délai. */
export async function commandeAdresseAEnvoyer(badgeuseId: string): Promise<string[]> {
  const [badgeuse] = await obtenirBase()
    .update(badgeuses)
    .set({ adresseEnvoyeeLe: new Date() })
    .where(and(eq(badgeuses.id, badgeuseId), isNull(badgeuses.adresseEnvoyeeLe), gt(badgeuses.adresseDemandeeLe, new Date(Date.now() - DELAI_CHANGEMENT_ADRESSE_MS))))
    .returning({ adresse: badgeuses.adresseDemandee });
  return badgeuse?.adresse ? [commandeAdresse(badgeuse.adresse)] : [];
}

export async function noterRetourAdresse(badgeuseId: string, code: number | null): Promise<void> {
  if (code === null) return;
  await obtenirBase().update(badgeuses).set({ adresseCode: code }).where(eq(badgeuses.id, badgeuseId));
  console.info("Réponse d'une badgeuse au changement d'adresse", { badgeuse: badgeuseId, code });
}
