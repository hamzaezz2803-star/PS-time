import "server-only";

import { and, asc, eq, gt, isNotNull, isNull, max, or } from "drizzle-orm";
import { DELAI_BADGEUSE_EN_LIGNE_MS, DELAI_ENROLEMENT_MS, DELAI_LECTURE_BADGEUSE_MS, DUREE_ENROLEMENT_MS, type Doigt } from "@/lib/constantes";
import { estEnLigne } from "@/lib/metier/badgeuses/adms";
import { commandesEnrolement, nomPourBadgeuse, numeroSurBadgeuse, statutEnrolement, type RetourEnrolement } from "@/lib/metier/badgeuses/envoi-employes";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import { TEXTES_PERSONNES } from "@/lib/textes/personnes";
import type { EnrolementsEmploye, Resultat } from "@/types";
import { obtenirBase } from "./base";
import { demanderLecture, elementsDeLEmploye } from "./badgeuses-identifiants";
import { badgeuses, employes, enrolementsBadgeuses } from "./schema";

const textes = TEXTES_PERSONNES.acces.enrolement;

const recent = (delaiMs: number) => new Date(Date.now() - delaiMs);

/**
 * Demande l'enregistrement de doigts sur une badgeuse autorisée et en ligne : elle ouvre elle-même
 * son écran pour cet employé et ce doigt. Seul le numéro du doigt part, jamais une empreinte.
 */
export async function demanderEnrolement(employeId: string, badgeuseId: string, doigts: readonly Doigt[]): Promise<Resultat<{ modele: string | null }>> {
  const base = obtenirBase();
  const [[badgeuse], [employe]] = await Promise.all([
    base.select().from(badgeuses).where(eq(badgeuses.id, badgeuseId)).limit(1),
    base.select({ numeroBadge: employes.numeroBadge }).from(employes).where(eq(employes.id, employeId)).limit(1),
  ]);
  if (!employe) return { ok: false, erreur: textes.introuvable };
  // Commandes ADMS et lecture C3 : protocole ZKTeco seulement.
  if (badgeuse && badgeuse.marque !== "zkteco") return { ok: false, erreur: TEXTES_APPAREILS.zktecoSeulement };
  if (!badgeuse?.estAutorisee || !estEnLigne(badgeuse.dernierContactLe, new Date(), DELAI_BADGEUSE_EN_LIGNE_MS)) return { ok: false, erreur: textes.horsLigne };
  if (!numeroSurBadgeuse(employe.numeroBadge)) return { ok: false, erreur: textes.sansNumero };

  await base.transaction(async (transaction) => {
    await transaction.select({ id: badgeuses.id }).from(badgeuses).where(eq(badgeuses.id, badgeuseId)).for("update");
    const [{ dernier }] = await transaction.select({ dernier: max(enrolementsBadgeuses.numero) }).from(enrolementsBadgeuses).where(eq(enrolementsBadgeuses.badgeuseId, badgeuseId));
    let numero = dernier ?? 0;
    for (const doigt of doigts) {
      numero += 1;
      const suivi = { numero, code: null, demandeLe: new Date(), envoyeLe: null };
      await transaction
        .insert(enrolementsBadgeuses)
        .values({ badgeuseId, employeId, doigt, ...suivi })
        .onConflictDoUpdate({ target: [enrolementsBadgeuses.badgeuseId, enrolementsBadgeuses.employeId, enrolementsBadgeuses.doigt], set: suivi });
    }
  });
  return { ok: true, donnees: { modele: badgeuse.modele } };
}

/** Seule badgeuse autorisée et en ligne, null s'il n'y en a aucune ou plusieurs (rien n'est deviné). */
export async function seuleBadgeuseEnLigne(): Promise<string | null> {
  const lignes = await obtenirBase()
    .select({ id: badgeuses.id })
    .from(badgeuses)
    .where(and(eq(badgeuses.estAutorisee, true), eq(badgeuses.marque, "zkteco"), gt(badgeuses.dernierContactLe, recent(DELAI_BADGEUSE_EN_LIGNE_MS))))
    .limit(2);
  return lignes.length === 1 ? lignes[0].id : null;
}

/**
 * Commandes de la prochaine demande, une seule à la fois : la badgeuse ne peut enregistrer qu'un
 * doigt en même temps. Une demande trop ancienne n'est plus envoyée (l'employé n'est plus devant).
 */
export async function commandesEnrolementAEnvoyer(badgeuseId: string): Promise<string[]> {
  const base = obtenirBase();
  const enCours = await base
    .select({ id: enrolementsBadgeuses.id })
    .from(enrolementsBadgeuses)
    .where(and(eq(enrolementsBadgeuses.badgeuseId, badgeuseId), isNull(enrolementsBadgeuses.code), gt(enrolementsBadgeuses.envoyeLe, recent(DUREE_ENROLEMENT_MS))))
    .limit(1);
  if (enCours.length > 0) return [];
  const [suivant] = await base
    .select({
      id: enrolementsBadgeuses.id,
      numero: enrolementsBadgeuses.numero,
      doigt: enrolementsBadgeuses.doigt,
      prenom: employes.prenom,
      nom: employes.nom,
      numeroBadge: employes.numeroBadge,
    })
    .from(enrolementsBadgeuses)
    .innerJoin(employes, eq(employes.id, enrolementsBadgeuses.employeId))
    .where(and(eq(enrolementsBadgeuses.badgeuseId, badgeuseId), isNull(enrolementsBadgeuses.envoyeLe), gt(enrolementsBadgeuses.demandeLe, recent(DELAI_ENROLEMENT_MS))))
    .orderBy(asc(enrolementsBadgeuses.numero))
    .limit(1);
  const numeroEmploye = suivant ? numeroSurBadgeuse(suivant.numeroBadge) : null;
  if (!suivant || !numeroEmploye) return [];
  await base.update(enrolementsBadgeuses).set({ envoyeLe: new Date() }).where(eq(enrolementsBadgeuses.id, suivant.id));
  return commandesEnrolement(suivant.numero, numeroEmploye, nomPourBadgeuse(suivant.prenom, suivant.nom), suivant.doigt);
}

/** Note la réponse de la badgeuse à une demande qu'elle a reçue. */
export async function noterEnrolements(badgeuseId: string, retours: readonly RetourEnrolement[]): Promise<void> {
  for (const { numero, code } of retours) {
    await obtenirBase()
      .update(enrolementsBadgeuses)
      .set({ code })
      .where(and(eq(enrolementsBadgeuses.badgeuseId, badgeuseId), eq(enrolementsBadgeuses.numero, numero), isNotNull(enrolementsBadgeuses.envoyeLe)));
    if (code === 0) await demanderLecture(badgeuseId);
    console.info("Réponse d'une badgeuse à l'enregistrement d'un doigt", { badgeuse: badgeuseId, numero, code });
  }
}

/** Doigt connu (0 à 9) : ni badge, ni visage, ni empreinte Hikvision sans doigt (e1, e2...). */
const estDoigt = (element: string): boolean => /^[0-9]$/.test(element);

/** Badgeuses autorisées, ce qu'elles ont en mémoire et état de chaque doigt demandé pour un employé. */
export async function lireEnrolements(employeId: string): Promise<EnrolementsEmploye> {
  const base = obtenirBase();
  const maintenant = new Date();
  const [lesBadgeuses, demandes, elements] = await Promise.all([
    base.select().from(badgeuses).where(eq(badgeuses.estAutorisee, true)).orderBy(asc(badgeuses.numeroSerie)).limit(50),
    base.select().from(enrolementsBadgeuses).where(eq(enrolementsBadgeuses.employeId, employeId)),
    elementsDeLEmploye(employeId),
  ]);
  return {
    badgeuses: lesBadgeuses.map((badgeuse) => {
      const presents = elements.filter((ligne) => ligne.badgeuseId === badgeuse.id).map((ligne) => ligne.element);
      const { lectureEnvoyeeLe: envoyeeLe, lectureTermineeLe: termineeLe } = badgeuse;
      const enLigne = estEnLigne(badgeuse.dernierContactLe, maintenant, DELAI_BADGEUSE_EN_LIGNE_MS);
      const estHikvision = badgeuse.marque === "hikvision";
      // Une Hikvision est lue sur-le-champ : jamais de lecture « en cours ».
      const sansReponse = !estHikvision && (envoyeeLe === null || ((termineeLe === null || termineeLe < envoyeeLe) && envoyeeLe > recent(DELAI_LECTURE_BADGEUSE_MS)));
      return {
        id: badgeuse.id,
        nom: textes.badgeuse(badgeuse.libelle ?? badgeuse.modele, badgeuse.adresse),
        marque: badgeuse.marque,
        estEnLigne: enLigne,
        lueLe: termineeLe?.toISOString() ?? null,
        lectureEnCours: enLigne && sansReponse,
        aBadge: presents.includes("badge"),
        aVisage: presents.includes("visage"),
        doigts: presents.filter(estDoigt).map(Number).sort((a, b) => a - b),
        nombreEmpreintes: presents.filter((element) => estDoigt(element) || /^e\d+$/.test(element)).length,
      };
    }),
    doigts: demandes.map((demande) => ({
      badgeuseId: demande.badgeuseId,
      doigt: demande.doigt,
      statut: statutEnrolement(demande, maintenant, DELAI_ENROLEMENT_MS, DUREE_ENROLEMENT_MS),
    })),
  };
}

/** Doigts déjà présents sur une badgeuse, enregistrés ou demandés pour un employé, toutes badgeuses (jamais redemandés seuls). */
export async function doigtsDejaDemandes(employeId: string): Promise<Set<number>> {
  const [demandes, elements] = await Promise.all([
    obtenirBase()
      .select({ doigt: enrolementsBadgeuses.doigt })
      .from(enrolementsBadgeuses)
      .where(and(eq(enrolementsBadgeuses.employeId, employeId), or(eq(enrolementsBadgeuses.code, 0), gt(enrolementsBadgeuses.demandeLe, recent(DELAI_ENROLEMENT_MS))))),
    elementsDeLEmploye(employeId),
  ]);
  return new Set([...demandes.map((ligne) => ligne.doigt), ...elements.filter(({ element }) => estDoigt(element)).map(({ element }) => Number(element))]);
}
