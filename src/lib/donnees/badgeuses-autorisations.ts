import "server-only";

import { and, asc, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { FUSEAU_HORAIRE, LIMITE_REGLES_CIBLEES } from "@/lib/constantes";
import { estConcerne, estDejaCouverte, viseEmploye, situationEmploye, type Cible, type Periode, type RegleCiblee } from "@/lib/metier/ciblage";
import { jourDansFuseau } from "@/lib/metier/dates";
import type { AutorisationBadgeuse, BadgeuseChoisissable } from "@/types";
import { obtenirBase } from "./base";
import { colonnesCible, croiser, jointuresCible, LIGNES_PAR_INSERTION, lireSituationEmploye, nommerCible } from "./cibles";
import { listerDepartements } from "./departements";
import { autorisationsBadgeuses as table, badgeuses, departements, employes, groupes } from "./schema";

const colonnesRegle = { employeId: table.employeId, groupeId: table.groupeId, departementId: table.departementId, dateDebut: table.dateDebut, dateFin: table.dateFin };
const colonnesBadgeuse = { code: badgeuses.code, libelle: badgeuses.libelle, modele: badgeuses.modele, numeroSerie: badgeuses.numeroSerie };

/** « ENT1 · Entrée principale », sinon le modèle, sinon le numéro de série. */
const nomBadgeuse = ({ code, libelle, modele, numeroSerie }: { code: string | null; libelle: string | null; modele: string | null; numeroSerie: string }) =>
  [code, libelle ?? modele ?? `n° ${numeroSerie}`].filter(Boolean).join(" · ");

/** Badgeuses à choisir, avec leur zone et si elles sont ouvertes à tous. */
export async function listerBadgeusesChoisissables(): Promise<BadgeuseChoisissable[]> {
  const base = obtenirBase();
  const [lignes, restreintes] = await Promise.all([
    base.select({ id: badgeuses.id, ...colonnesBadgeuse, marque: badgeuses.marque, zone: departements.nom }).from(badgeuses).leftJoin(departements, eq(departements.id, badgeuses.departementId)).orderBy(asc(badgeuses.code), asc(badgeuses.numeroSerie)).limit(200),
    base.selectDistinct({ id: table.badgeuseId }).from(table),
  ]);
  const idsRestreintes = new Set(restreintes.map(({ id }) => id));
  return lignes.map((ligne) => ({
    id: ligne.id,
    nom: nomBadgeuse(ligne),
    marque: ligne.marque,
    numeroSerie: ligne.numeroSerie,
    zone: ligne.zone,
    estRestreinte: idsRestreintes.has(ligne.id),
  }));
}

export async function listerAutorisations(): Promise<AutorisationBadgeuse[]> {
  const jointures = jointuresCible(table);
  const lignes = await obtenirBase()
    .select({ id: table.id, ...colonnesBadgeuse, dateDebut: table.dateDebut, dateFin: table.dateFin, ...colonnesCible })
    .from(table)
    .innerJoin(badgeuses, eq(badgeuses.id, table.badgeuseId))
    .leftJoin(employes, jointures.employe)
    .leftJoin(groupes, jointures.groupe)
    .leftJoin(departements, jointures.departement)
    .orderBy(asc(badgeuses.code), asc(badgeuses.numeroSerie), desc(table.dateDebut), asc(table.id))
    .limit(LIMITE_REGLES_CIBLEES);
  return lignes.map((ligne) => {
    const badgeuse = nomBadgeuse(ligne);
    const cible = nommerCible(ligne);
    return { id: ligne.id, nom: `${badgeuse} · ${cible.cible}`, badgeuse, dateDebut: ligne.dateDebut, dateFin: ligne.dateFin, ...cible };
  });
}

/** Autorise des cibles sur des badgeuses ; ce qui est déjà couvert n'est pas répété. Renvoie le nombre de lignes créées. */
export async function creerAutorisations(badgeuseIds: readonly string[], cibles: readonly Cible[], periode: Periode, auteurId: string): Promise<number> {
  return obtenirBase().transaction(async (transaction) => {
    // Badgeuses verrouillées : deux enregistrements simultanés ne créent pas deux fois la même ligne.
    await transaction.select({ id: badgeuses.id }).from(badgeuses).where(inArray(badgeuses.id, [...badgeuseIds])).orderBy(asc(badgeuses.id)).for("update");
    const existantes = await transaction.select({ badgeuseId: table.badgeuseId, ...colonnesRegle }).from(table).where(inArray(table.badgeuseId, [...badgeuseIds]));
    const nouvelles = croiser(badgeuseIds, cibles, (badgeuseId, cible) => ({ badgeuseId, ...cible, ...periode, saisiPar: auteurId })).filter(
      (nouvelle) => !estDejaCouverte(nouvelle, existantes.filter((existante) => existante.badgeuseId === nouvelle.badgeuseId)),
    );
    for (let debut = 0; debut < nouvelles.length; debut += LIGNES_PAR_INSERTION) await transaction.insert(table).values(nouvelles.slice(debut, debut + LIGNES_PAR_INSERTION));
    // Les autorisations viennent de changer : l'ancien refus signalé n'est plus d'actualité.
    await transaction.update(badgeuses).set({ refusEmployeId: null, refusLe: null }).where(inArray(badgeuses.id, [...badgeuseIds]));
    return nouvelles.length;
  });
}

/** Change la période d'une autorisation ; null si elle n'existe plus, sinon le nom de la badgeuse. */
export async function modifierAutorisationParId(id: string, periode: Periode): Promise<string | null> {
  const [modifiee] = await obtenirBase().update(table).set(periode).where(eq(table.id, id)).returning({ badgeuseId: table.badgeuseId });
  return modifiee ? nomDeLaBadgeuse(modifiee.badgeuseId) : null;
}

export async function supprimerAutorisationParId(id: string): Promise<string | null> {
  const [supprimee] = await obtenirBase().delete(table).where(eq(table.id, id)).returning({ badgeuseId: table.badgeuseId });
  return supprimee ? nomDeLaBadgeuse(supprimee.badgeuseId) : null;
}

async function nomDeLaBadgeuse(id: string): Promise<string> {
  const [badgeuse] = await obtenirBase().select(colonnesBadgeuse).from(badgeuses).where(eq(badgeuses.id, id)).limit(1);
  return badgeuse ? nomBadgeuse(badgeuse) : "";
}

const reglesDeLaBadgeuse = (badgeuseId: string): Promise<RegleCiblee[]> => obtenirBase().select(colonnesRegle).from(table).where(eq(table.badgeuseId, badgeuseId));

/** Vrai si l'employé peut pointer sur cette badgeuse un de ces jours ; une badgeuse sans autorisation est ouverte à tous. */
export async function peutPointerSur(badgeuseId: string, employeId: string, jours: readonly string[]): Promise<boolean> {
  const regles = await reglesDeLaBadgeuse(badgeuseId);
  if (regles.length === 0) return true;
  const situation = await lireSituationEmploye(employeId);
  return situation !== null && jours.some((jour) => estConcerne(regles, situation, jour));
}

/**
 * Périodes d'autorisation encore en cours ou à venir de chaque employé sur la badgeuse ; null si elle
 * est ouverte à tous (aucune autorisation). Un employé absent de la carte n'y est pas autorisé.
 */
export async function periodesSurBadgeuse<T extends { id: string; groupeId: string | null; departementId: string }>(badgeuseId: string, liste: readonly T[]): Promise<Map<string, Periode[]> | null> {
  const base = obtenirBase();
  const aujourdhui = jourDansFuseau(new Date(), FUSEAU_HORAIRE);
  const [toutes, enCours, arbre] = await Promise.all([
    base.select({ id: table.id }).from(table).where(eq(table.badgeuseId, badgeuseId)).limit(1),
    base.select(colonnesRegle).from(table).where(and(eq(table.badgeuseId, badgeuseId), or(isNull(table.dateFin), gte(table.dateFin, aujourdhui)))),
    listerDepartements(),
  ]);
  if (toutes.length === 0) return null;
  const periodes = new Map<string, Periode[]>();
  for (const employe of liste) {
    const situation = situationEmploye(employe, arbre);
    const siennes = enCours.filter((regle) => viseEmploye(regle, situation)).map(({ dateDebut, dateFin }) => ({ dateDebut, dateFin }));
    if (siennes.length > 0) periodes.set(employe.id, siennes);
  }
  return periodes;
}

/** Parmi ces employés, ceux à envoyer à la badgeuse : autorisés aujourd'hui ou plus tard (tous si elle est ouverte). */
export async function employesAutorises<T extends { id: string; groupeId: string | null; departementId: string }>(badgeuseId: string, liste: readonly T[]): Promise<T[]> {
  const periodes = await periodesSurBadgeuse(badgeuseId, liste);
  return periodes === null ? [...liste] : liste.filter(({ id }) => periodes.has(id));
}
