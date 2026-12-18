import "server-only";

import { createHmac } from "node:crypto";
import { and, count, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { BADGEUSES_A_AUTORISER_MAX, DELAI_DOUBLE_PASSAGE_MS, ECRITURE_CONTACT_BADGEUSE_MS, ETATS_POINTAGE, FUSEAU_HORAIRE, type MoyenPointage } from "@/lib/constantes";
import { instantDuPassage, moyenDuPassage, type Passage } from "@/lib/metier/badgeuses/adms";
import { jourDansFuseau } from "@/lib/metier/dates";
import { etatDetecte } from "@/lib/metier/pointage-distance";
import type { EtatPointage } from "@/lib/validation/pointage";
import { obtenirBase } from "./base";
import { peutPointerSur } from "./badgeuses-autorisations";
import { listerPointagesDuJour } from "./pointage-distance";
import { SANS_ADRESSE_DEMANDEE } from "./badgeuses-gestion";
import { badgeuses, employes, pointages } from "./schema";

/**
 * Note l'appel d'une badgeuse et dit si elle est autorisée. Une badgeuse inconnue est ajoutée sans
 * aucun droit (nombre limité). Écriture espacée : la badgeuse appelle toutes les quelques secondes.
 */
export async function signalerAppel(numeroSerie: string, adresse: string): Promise<{ id: string; nom: string | null; estAutorisee: boolean } | null> {
  const base = obtenirBase();
  const maintenant = new Date();
  const [connue] = await base.select().from(badgeuses).where(eq(badgeuses.numeroSerie, numeroSerie)).limit(1);
  if (connue) {
    // ADMS : protocole ZKTeco. Un appel au nom d'une autre marque (n° de série visible par SADP) ne déplace rien.
    if (connue.marque !== "zkteco") return null;
    if (connue.adresse !== adresse || maintenant.getTime() - connue.dernierContactLe.getTime() > ECRITURE_CONTACT_BADGEUSE_MS) {
      const atteinte = connue.adresseDemandee === adresse ? SANS_ADRESSE_DEMANDEE : {};
      await base.update(badgeuses).set({ adresse, dernierContactLe: maintenant, ...atteinte }).where(eq(badgeuses.id, connue.id));
    }
    return { id: connue.id, nom: connue.libelle ?? connue.modele, estAutorisee: connue.estAutorisee };
  }
  const [{ total }] = await base.select({ total: count() }).from(badgeuses).where(eq(badgeuses.estAutorisee, false));
  if (total >= BADGEUSES_A_AUTORISER_MAX) return null;
  const [creee] = await base
    .insert(badgeuses)
    .values({ numeroSerie, adresse, dernierContactLe: maintenant })
    .onConflictDoNothing({ target: badgeuses.numeroSerie })
    .returning({ id: badgeuses.id });
  return creee ? { id: creee.id, nom: null, estAutorisee: false } : null;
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

/** Pointage déjà en base (envoi répété) : son état, s'il est connu. */
type Double = { double: EtatPointage | null };
/** Employé reconnu, mais sans autorisation sur cette badgeuse. */
type Refus = { refuse: string };

/**
 * Enregistre un passage : l'employé est celui du numéro reconnu par la badgeuse (employeDuNumero).
 * Entrée ou sortie d'après son pointage précédent de la journée de service. L'employé est
 * verrouillé : un envoi répété ou simultané ne crée jamais deux pointages.
 */
async function enregistrerPassage(badgeuseId: string, passage: Passage, horodatage: Date): Promise<PointageBadgeuse | Double | Refus | "inconnu"> {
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
      .select({ id: pointages.id, etat: pointages.etat })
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
      // Colonne en texte en base : relue comme état connu, sinon inconnue.
      return { double: ETATS_POINTAGE.find((etat) => etat === voisin[0].etat) ?? null };
    }

    const precedents = (await listerPointagesDuJour(employe.id, horodatage)).filter((pointage) => new Date(pointage.horodatage) < horodatage);
    // Autorisé le jour du passage, ou le jour où son service a commencé (sortie d'une nuit après minuit).
    const jours = [horodatage, ...precedents.slice(0, 1).map((pointage) => new Date(pointage.horodatage))].map((instant) => jourDansFuseau(instant, FUSEAU_HORAIRE));
    if (!(await peutPointerSur(badgeuseId, employe.id, jours))) return { refuse: employe.id };
    const etat = etatDetecte("presence", precedents.map((pointage) => pointage.etat));
    // Codes sans donnée personnelle : utiles pour reconnaître les modes d'un autre modèle.
    if (!moyen) console.info("Moyen de pointage non reconnu", { verification: passage.verification, evenement: passage.evenement });
    const inseres = await transaction.insert(pointages).values({ employeId: employe.id, horodatage, etat, source: "badgeuse", moyen }).onConflictDoNothing().returning({ id: pointages.id });
    return inseres.length > 0 ? { employeId: employe.id, nom: `${employe.prenom} ${employe.nom}`, etat, moyen, horodatage } : { double: etat };
  });
}

/** Issue d'un passage : pointage créé, déjà en base (avec son état), badge d'aucun employé, ou ignoré. */
export type IssuePassage =
  | { resultat: "enregistre"; pointage: PointageBadgeuse }
  | { resultat: "double"; etat: EtatPointage | null }
  | { resultat: "inconnu" | "non_autorise" | "ignore" };

/** Enregistre un seul passage et le note sur la badgeuse (dernier passage, badge inconnu). */
export async function enregistrerPassageBadgeuse(badgeuseId: string, passage: Passage, maintenant: Date): Promise<IssuePassage> {
  const horodatage = instantDuPassage(passage, maintenant);
  if (!horodatage) return { resultat: "ignore" };
  const issue = await enregistrerPassage(badgeuseId, passage, horodatage);
  if (issue === "inconnu") {
    await obtenirBase().update(badgeuses).set({ badgeInconnu: passage.numeroBadge, badgeInconnuLe: horodatage }).where(eq(badgeuses.id, badgeuseId));
    return { resultat: "inconnu" };
  }
  if ("refuse" in issue) {
    await obtenirBase().update(badgeuses).set({ refusEmployeId: issue.refuse, refusLe: horodatage }).where(and(eq(badgeuses.id, badgeuseId), or(isNull(badgeuses.refusLe), lte(badgeuses.refusLe, horodatage))));
    return { resultat: "non_autorise" };
  }
  if ("double" in issue) return { resultat: "double", etat: issue.double };
  await obtenirBase().update(badgeuses).set({ dernierPassageLe: horodatage }).where(eq(badgeuses.id, badgeuseId));
  return { resultat: "enregistre", pointage: issue };
}

/** Enregistre les passages réussis d'un envoi, dans l'ordre du temps ; le bilan est sans donnée personnelle. */
export async function enregistrerPassages(badgeuseId: string, passages: readonly Passage[]): Promise<{ bilan: Record<IssuePassage["resultat"], number>; crees: PointageBadgeuse[] }> {
  const crees: PointageBadgeuse[] = [];
  const bilan: Record<IssuePassage["resultat"], number> = { enregistre: 0, double: 0, inconnu: 0, non_autorise: 0, ignore: 0 };
  const maintenant = new Date();
  const instant = (passage: Passage) => instantDuPassage(passage, maintenant)?.getTime() ?? 0;
  for (const passage of [...passages].sort((a, b) => instant(a) - instant(b))) {
    const issue = await enregistrerPassageBadgeuse(badgeuseId, passage, maintenant);
    if (issue.resultat === "enregistre") crees.push(issue.pointage);
    bilan[issue.resultat] += 1;
  }
  return { bilan, crees };
}
