import "server-only";

import { and, asc, eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import { CATEGORIES_COULEUR_PLANNING, CLES_COULEURS_PLANNING, type CategorieCouleurPlanning } from "@/lib/constantes";
import { FORMAT_COULEUR } from "@/lib/metier/couleurs";
import type { ChoixCouleur, CodesAColorer, CouleurDuCode, CouleursPlanning, CouleurSaisie } from "@/lib/metier/couleurs-planning";
import { obtenirBase } from "./base";
import type { Transaction } from "./utilisateurs";
import { evenements, parametres, profilsHoraires } from "./schema";

const couleurLue = (valeur: string | null | undefined): string | null => (valeur && FORMAT_COULEUR.test(valeur) ? valeur : null);
const cleDefaut = (categorie: CategorieCouleurPlanning, partie: "fond" | "texte") => `planning_${categorie}_${partie}`;

/** Couleurs par défaut de chaque catégorie (table `parametres`). */
async function lireDefauts(): Promise<Record<CategorieCouleurPlanning, CouleurSaisie>> {
  const lignes = await obtenirBase().select({ cle: parametres.cle, valeur: parametres.valeur }).from(parametres).where(inArray(parametres.cle, CLES_COULEURS_PLANNING));
  const valeurs = new Map(lignes.map(({ cle, valeur }) => [cle, valeur]));
  return Object.fromEntries(
    CATEGORIES_COULEUR_PLANNING.map((categorie) => [categorie, { fond: couleurLue(valeurs.get(cleDefaut(categorie, "fond"))), texte: couleurLue(valeurs.get(cleDefaut(categorie, "texte"))) }]),
  ) as Record<CategorieCouleurPlanning, CouleurSaisie>;
}

type LigneCouleur = { code: string; nom: string; couleurFond: string | null; couleurTexte: string | null };

const parCode = (lignes: readonly LigneCouleur[]): ReadonlyMap<string, CouleurDuCode> =>
  new Map(lignes.map((ligne) => [ligne.code, { nom: ligne.nom, fond: couleurLue(ligne.couleurFond), texte: couleurLue(ligne.couleurTexte) }]));

/** Couleurs choisies pour les codes et les catégories (lues à chaque affichage du planning). */
export async function lireCouleursPlanning(): Promise<CouleursPlanning> {
  const base = obtenirBase();
  const colonnes = <T extends typeof evenements | typeof profilsHoraires>(table: T) => ({ code: table.code, nom: table.nom, couleurFond: table.couleurFond, couleurTexte: table.couleurTexte });
  const [lignesEvenements, lignesProfils, defauts] = await Promise.all([
    base.select(colonnes(evenements)).from(evenements).where(or(isNotNull(evenements.couleurFond), isNotNull(evenements.couleurTexte))),
    base.select(colonnes(profilsHoraires)).from(profilsHoraires).where(or(isNotNull(profilsHoraires.couleurFond), isNotNull(profilsHoraires.couleurTexte))),
    lireDefauts(),
  ]);
  return { evenements: parCode(lignesEvenements), profils: parCode(lignesProfils), defauts };
}

/** Tous les événements et profils horaires, par code, et les couleurs par défaut, pour l'écran Apparence. */
export async function listerCodesAColorer(): Promise<CodesAColorer> {
  const base = obtenirBase();
  const colonnes = <T extends typeof evenements | typeof profilsHoraires>(table: T) => ({ id: table.id, code: table.code, nom: table.nom, type: table.type, couleurFond: table.couleurFond, couleurTexte: table.couleurTexte });
  const [lignesEvenements, lignesProfils, defauts] = await Promise.all([
    base.select(colonnes(evenements)).from(evenements).orderBy(asc(evenements.code)),
    base.select(colonnes(profilsHoraires)).from(profilsHoraires).orderBy(asc(profilsHoraires.code)),
    lireDefauts(),
  ]);
  const lire = ({ couleurFond, couleurTexte, ...ligne }: (typeof lignesEvenements)[number]) => ({ ...ligne, fond: couleurLue(couleurFond), texte: couleurLue(couleurTexte) });
  return { evenements: lignesEvenements.map(lire), profils: lignesProfils.map(lire), defauts };
}

/** Écrit une couleur par défaut ; renvoie 1 si elle a changé. */
async function enregistrerDefaut(transaction: Transaction, cle: string, valeur: string | null, auteurId: string): Promise<number> {
  if (valeur === null) return (await transaction.delete(parametres).where(eq(parametres.cle, cle)).returning({ id: parametres.id })).length;
  const lignes = await transaction
    .insert(parametres)
    .values({ cle, valeur, modifiePar: auteurId })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: auteurId }, setWhere: sql`${parametres.valeur} IS DISTINCT FROM ${valeur}` })
    .returning({ id: parametres.id });
  return lignes.length;
}

/**
 * Enregistre les couleurs (déjà validées) en une transaction ; renvoie le nombre de codes et de
 * couleurs par défaut changés (une couleur identique ou un code supprimé entre-temps ne compte pas).
 */
export async function enregistrerCouleursPlanning(choix: readonly ChoixCouleur[], auteurId: string): Promise<number> {
  return obtenirBase().transaction(async (transaction) => {
    let modifiees = 0;
    for (const { genre, id, fond, texte } of choix) {
      if (genre === "defaut") {
        const categorie = id as CategorieCouleurPlanning;
        const changes = (await enregistrerDefaut(transaction, cleDefaut(categorie, "fond"), fond, auteurId)) + (await enregistrerDefaut(transaction, cleDefaut(categorie, "texte"), texte, auteurId));
        modifiees += changes > 0 ? 1 : 0;
        continue;
      }
      const table = genre === "evenement" ? evenements : profilsHoraires;
      const lignes = await transaction
        .update(table)
        .set({ couleurFond: fond, couleurTexte: texte })
        .where(and(eq(table.id, id), sql`(${table.couleurFond} IS DISTINCT FROM ${fond} OR ${table.couleurTexte} IS DISTINCT FROM ${texte})`))
        .returning({ id: table.id });
      modifiees += lignes.length;
    }
    return modifiees;
  });
}
