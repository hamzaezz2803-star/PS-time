import "server-only";

import { and, asc, count, desc, eq, getTableColumns, gt, inArray, isNull, or } from "drizzle-orm";
import { DELAI_BADGEUSE_EN_LIGNE_MS, DELAI_CHANGEMENT_ADRESSE_MS, DELAI_ENROLEMENT_MS } from "@/lib/constantes";
import { estEnLigne } from "@/lib/metier/badgeuses/adms";
import { commandeAdresse, refusAdresse, statutAdresse } from "@/lib/metier/badgeuses/adresse";
import { changementIdentifiants, etatIdentifiants } from "@/lib/metier/badgeuses/identifiants-appareil";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { FicheBadgeuse } from "@/lib/validation/badgeuses";
import type { BadgeuseConnue } from "@/types";
import { obtenirBase } from "./base";
import { reseauxDuServeur } from "./badgeuses";
import { avancementEnvois } from "./badgeuses-envois";
import { indexEnDoublon } from "./erreurs";
import { badgeuses, departements, employes, enrolementsBadgeuses, envoisBadgeuses, identifiantsBadgeuses } from "./schema";

const textes = TEXTES_APPAREILS.connues;

export const SANS_ADRESSE_DEMANDEE = { adresseDemandee: null, adresseDemandeeLe: null, adresseEnvoyeeLe: null, adresseCode: null };

/** De quoi nommer une badgeuse dans l'historique. */
type NomBadgeuse = { numeroSerie: string; modele: string | null; code: string | null; libelle: string | null };
const colonnesNom = { numeroSerie: badgeuses.numeroSerie, modele: badgeuses.modele, code: badgeuses.code, libelle: badgeuses.libelle };

/** Badgeuses qui ont déjà appelé le serveur, celles à autoriser d'abord. */
export async function listerBadgeusesConnues(): Promise<BadgeuseConnue[]> {
  const base = obtenirBase();
  const maintenant = new Date();
  const [lignes, envois, badges, doigts] = await Promise.all([
    base
      .select({ ...getTableColumns(badgeuses), zone: departements.nom, refusPrenom: employes.prenom, refusNom: employes.nom })
      .from(badgeuses)
      .leftJoin(departements, eq(departements.id, badgeuses.departementId))
      .leftJoin(employes, eq(employes.id, badgeuses.refusEmployeId))
      .orderBy(asc(badgeuses.estAutorisee), desc(badgeuses.dernierContactLe))
      .limit(200),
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
      marque: ligne.marque,
      // Jamais le mot de passe, même chiffré : seulement s'il faut le saisir.
      etatIdentifiants: etatIdentifiants(ligne.marque, ligne.identifiantAppareil, ligne.identifiantsRefusesLe),
      identifiantAppareil: ligne.identifiantAppareil,
      modele: ligne.modele,
      code: ligne.code,
      libelle: ligne.libelle,
      departementId: ligne.departementId,
      zone: ligne.zone,
      refus: ligne.refusNom !== null && ligne.refusLe ? { employe: `${ligne.refusPrenom} ${ligne.refusNom}`, le: ligne.refusLe.toISOString() } : null,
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

type LigneBadgeuse = typeof badgeuses.$inferSelect;

/** Raison de refuser cette nouvelle adresse à une badgeuse (autorisée et en ligne, même réseau, adresse libre), sinon null. */
function erreurAdresse(badgeuse: LigneBadgeuse, toutes: readonly LigneBadgeuse[], adresse: string): string | null {
  // La nouvelle adresse est remise par une commande ADMS, que seules les ZKTeco comprennent.
  if (badgeuse.marque !== "zkteco") return TEXTES_APPAREILS.zktecoSeulement;
  if (!badgeuse.estAutorisee || !estEnLigne(badgeuse.dernierContactLe, new Date(), DELAI_BADGEUSE_EN_LIGNE_MS)) return textes.adresse.horsLigne;
  const autres = toutes.filter((ligne) => ligne.id !== badgeuse.id).flatMap((ligne) => [ligne.adresse, ligne.adresseDemandee ?? ligne.adresse]);
  const refus = refusAdresse(badgeuse.adresse, adresse, [...autres, ...reseauxDuServeur().map((reseau) => reseau.adresseServeur)]);
  return refus ? textes.adresse.refus[refus] : null;
}

export type ResultatFiche =
  | { ok: true; badgeuse: NomBadgeuse; ancienneAdresse: string | null; identifiantsModifies: boolean }
  | { ok: false; champ: "code" | "adresse" | "motDePasseAppareil" | null; erreur: string };

/**
 * Enregistre la fiche d'une badgeuse (code, libellé, zone) et, si l'adresse IP change, la lui
 * demande : elle vient chercher la commande. Tout ou rien : une adresse refusée n'enregistre rien.
 */
export async function modifierFicheBadgeuse(id: string, { adresse, identifiantAppareil, motDePasseChiffre, ...fiche }: FicheBadgeuse): Promise<ResultatFiche> {
  try {
    return await obtenirBase().transaction(async (transaction) => {
      // Toutes verrouillées : deux badgeuses ne reçoivent jamais la même adresse.
      const toutes = await transaction.select().from(badgeuses).orderBy(asc(badgeuses.id)).for("update");
      const badgeuse = toutes.find((ligne) => ligne.id === id);
      if (!badgeuse) return { ok: false, champ: null, erreur: textes.introuvable };
      const changeAdresse = adresse !== badgeuse.adresse;
      const erreur = changeAdresse ? erreurAdresse(badgeuse, toutes, adresse) : null;
      if (erreur) return { ok: false, champ: "adresse", erreur };
      const identifiants = changementIdentifiants({ identifiant: badgeuse.identifiantAppareil, motDePasseChiffre: badgeuse.motDePasseChiffre }, { identifiant: identifiantAppareil, motDePasseChiffre });
      if (!identifiants.ok) return { ok: false, champ: "motDePasseAppareil", erreur: textes.fiche.erreurs.motDePasseManquant };
      const demande = changeAdresse ? { ...SANS_ADRESSE_DEMANDEE, adresseDemandee: adresse, adresseDemandeeLe: new Date() } : {};
      // Effacer des identifiants qui n'existaient pas (ZKTeco) n'est pas un changement à tracer.
      const identifiantsModifies = Object.keys(identifiants.colonnes).length > 0 && (badgeuse.identifiantAppareil !== null || identifiantAppareil !== null);
      const [modifiee] = await transaction.update(badgeuses).set({ ...fiche, ...demande, ...identifiants.colonnes }).where(eq(badgeuses.id, id)).returning(colonnesNom);
      return { ok: true, badgeuse: modifiee, ancienneAdresse: changeAdresse ? badgeuse.adresse : null, identifiantsModifies };
    });
  } catch (erreur) {
    if (indexEnDoublon(erreur) === "badgeuses_code_idx") return { ok: false, champ: "code", erreur: textes.fiche.erreurs.codePris };
    throw erreur;
  }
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
