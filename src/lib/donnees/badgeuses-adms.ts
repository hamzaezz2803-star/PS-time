import "server-only";

import { createHmac } from "node:crypto";
import { and, count, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import {
  ANCIENNETE_PASSAGE_MAX_JOURS,
  BADGEUSES_A_AUTORISER_MAX,
  DELAI_DOUBLE_PASSAGE_MS,
  ECRITURE_CONTACT_BADGEUSE_MS,
  FUSEAU_HORAIRE,
  type MoyenPointage,
  UN_JOUR_MILLISECONDES,
} from "@/lib/constantes";
import { estPassageReussi, moyenDuPassage, type Passage } from "@/lib/metier/badgeuses/adms";
import { etatDetecte } from "@/lib/metier/pointage-distance";
import { estDansLeFutur, heureLocaleVersUtc } from "@/lib/metier/pointages";
import type { EtatPointage } from "@/lib/validation/pointage";
import { obtenirBase } from "./base";
import { listerPointagesDuJour } from "./pointage-distance";
import { SANS_ADRESSE_DEMANDEE } from "./badgeuses-gestion";
import { badgeuses, employes, pointages } from "./schema";

/**
 * Note l'appel d'une badgeuse et dit si elle est autorisée. Une badgeuse inconnue est ajoutée sans
 * aucun droit (nombre limité). Écriture espacée : la badgeuse appelle toutes les quelques secondes.
 */
export async function signalerAppel(numeroSerie: string, adresse: string): Promise<{ id: string; modele: string | null; estAutorisee: boolean } | null> {
  const base = obtenirBase();
  const maintenant = new Date();
  const [connue] = await base.select().from(badgeuses).where(eq(badgeuses.numeroSerie, numeroSerie)).limit(1);
  if (connue) {
    if (connue.adresse !== adresse || maintenant.getTime() - connue.dernierContactLe.getTime() > ECRITURE_CONTACT_BADGEUSE_MS) {
      const atteinte = connue.adresseDemandee === adresse ? SANS_ADRESSE_DEMANDEE : {};
      await base.update(badgeuses).set({ adresse, dernierContactLe: maintenant, ...atteinte }).where(eq(badgeuses.id, connue.id));
    }
    return { id: connue.id, modele: connue.modele, estAutorisee: connue.estAutorisee };
  }
  const [{ total }] = await base.select({ total: count() }).from(badgeuses).where(eq(badgeuses.estAutorisee, false));
  if (total >= BADGEUSES_A_AUTORISER_MAX) return null;
  const [creee] = await base
    .insert(badgeuses)
    .values({ numeroSerie, adresse, dernierContactLe: maintenant })
    .onConflictDoNothing({ target: badgeuses.numeroSerie })
    .returning({ id: badgeuses.id });
  return creee ? { id: creee.id, modele: null, estAutorisee: false } : null;
}

export async function enregistrerIdentite(id: string, identite: { modele: string | null; version: string | null }): Promise<void> {
  if (!identite.modele && !identite.version) return;
  await obtenirBase().update(badgeuses).set(identite).where(eq(badgeuses.id, id));
}

/** Code propre à une badgeuse, calculé à partir du secret de l'installation (jamais stocké). */
export function codeEnregistrement(numeroSerie: string, usage: "code" | "session"): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET manquant.");
  return createHmac("sha256", secret).update(`ps-time-badgeuse\n${usage}\n${numeroSerie}`).digest("hex").slice(0, 32);
}

type ResultatPassage = "enregistre" | "double" | "inconnu" | "ignore";

/** Pointage créé par un passage, pour la notification et l'historique. */
export type PointageBadgeuse = { employeId: string; nom: string; etat: EtatPointage; moyen: MoyenPointage | null; horodatage: Date };

/**
 * Employé d'un numéro reconnu par la badgeuse : celui dont c'est exactement le badge, sinon le seul
 * dont les chiffres du badge donnent ce numéro (1001 pour B1001). Rien n'est deviné si plusieurs.
 */
async function employeDuNumero(numero: string): Promise<string | null> {
  const chiffres = sql`ltrim(regexp_replace(${employes.numeroBadge}, '[^0-9]', '', 'g'), '0')`;
  const lignes = await obtenirBase()
    .select({ id: employes.id, numeroBadge: employes.numeroBadge })
    .from(employes)
    .where(or(eq(sql`lower(${employes.numeroBadge})`, numero.toLowerCase()), eq(chiffres, numero)))
    .limit(20);
  const exact = lignes.find((ligne) => ligne.numeroBadge.toLowerCase() === numero.toLowerCase());
  return (exact ?? (lignes.length === 1 ? lignes[0] : null))?.id ?? null;
}

/**
 * Enregistre un passage : l'employé est celui du numéro reconnu par la badgeuse (employeDuNumero).
 * Entrée ou sortie d'après son pointage précédent de la journée de service. L'employé est
 * verrouillé : un envoi répété ou simultané ne crée jamais deux pointages.
 */
async function enregistrerPassage(passage: Passage, horodatage: Date): Promise<PointageBadgeuse | "double" | "inconnu"> {
  return obtenirBase().transaction(async (transaction) => {
    const employeId = await employeDuNumero(passage.numeroBadge);
    if (!employeId) return "inconnu";
    const [employe] = await transaction
      .select({ id: employes.id, prenom: employes.prenom, nom: employes.nom })
      .from(employes)
      .where(eq(employes.id, employeId))
      .for("update").limit(1);
    if (!employe) return "inconnu";

    const voisin = await transaction
      .select({ id: pointages.id })
      .from(pointages)
      .where(
        and(
          eq(pointages.employeId, employe.id),
          eq(pointages.source, "badgeuse"),
          gte(pointages.horodatage, new Date(horodatage.getTime() - DELAI_DOUBLE_PASSAGE_MS)),
          lte(pointages.horodatage, new Date(horodatage.getTime() + DELAI_DOUBLE_PASSAGE_MS)),
        ),
      )
      .limit(1);
    const moyen = moyenDuPassage(passage);
    if (voisin.length > 0) {
      // Déjà reçu sans son moyen (pointage plus ancien) : complété, jamais remplacé.
      if (moyen) await transaction.update(pointages).set({ moyen }).where(and(eq(pointages.id, voisin[0].id), eq(pointages.horodatage, horodatage), isNull(pointages.moyen)));
      return "double";
    }

    const precedents = (await listerPointagesDuJour(employe.id, horodatage)).filter((pointage) => new Date(pointage.horodatage) < horodatage);
    const etat = etatDetecte("presence", precedents.map((pointage) => pointage.etat));
    // Codes sans donnée personnelle : utiles pour reconnaître les modes d'un autre modèle.
    if (!moyen) console.info("Moyen de pointage non reconnu", { verification: passage.verification, evenement: passage.evenement });
    const inseres = await transaction.insert(pointages).values({ employeId: employe.id, horodatage, etat, source: "badgeuse", moyen }).onConflictDoNothing().returning({ id: pointages.id });
    return inseres.length > 0 ? { employeId: employe.id, nom: `${employe.prenom} ${employe.nom}`, etat, moyen, horodatage } : "double";
  });
}

/** Instant d'un passage (heure de Casablanca affichée par la badgeuse), null s'il n'est pas vraisemblable. */
function instantDuPassage(passage: Passage, maintenant: Date): Date | null {
  const minute = heureLocaleVersUtc(passage.jour, passage.heure, FUSEAU_HORAIRE);
  if (!minute) return null;
  const horodatage = new Date(minute.getTime() + passage.secondes * 1000);
  const tropAncien = maintenant.getTime() - horodatage.getTime() > ANCIENNETE_PASSAGE_MAX_JOURS * UN_JOUR_MILLISECONDES;
  return tropAncien || estDansLeFutur(horodatage, maintenant) ? null : horodatage;
}

/** Enregistre les passages réussis d'un envoi, dans l'ordre du temps ; le bilan est sans donnée personnelle. */
export async function enregistrerPassages(badgeuseId: string, passages: readonly Passage[]): Promise<{ bilan: Record<ResultatPassage, number>; crees: PointageBadgeuse[] }> {
  const crees: PointageBadgeuse[] = [];
  const bilan: Record<ResultatPassage, number> = { enregistre: 0, double: 0, inconnu: 0, ignore: 0 };
  const maintenant = new Date();
  const aTraiter = passages
    .map((passage) => ({ passage, horodatage: estPassageReussi(passage.evenement) ? instantDuPassage(passage, maintenant) : null }))
    .sort((a, b) => (a.horodatage?.getTime() ?? 0) - (b.horodatage?.getTime() ?? 0));

  for (const { passage, horodatage } of aTraiter) {
    const issue = horodatage ? await enregistrerPassage(passage, horodatage) : "ignore";
    const resultat = typeof issue === "string" ? issue : "enregistre";
    if (typeof issue !== "string") crees.push(issue);
    bilan[resultat] += 1;
    if (resultat === "enregistre") await obtenirBase().update(badgeuses).set({ dernierPassageLe: horodatage }).where(eq(badgeuses.id, badgeuseId));
    if (resultat === "inconnu") await obtenirBase().update(badgeuses).set({ badgeInconnu: passage.numeroBadge, badgeInconnuLe: horodatage }).where(eq(badgeuses.id, badgeuseId));
  }
  return { bilan, crees };
}
