import "server-only";

import { asc, count, eq, inArray, max, sql } from "drizzle-orm";
import { NIVEAUX_MAX } from "@/lib/constantes";
import { niveauVoisin, peutEchanger } from "@/lib/metier/niveaux";
import type { DonneesNiveau } from "@/lib/validation/niveau";
import type { Niveau } from "@/types";
import { obtenirBase } from "./base";
import { departements, niveaux } from "./schema";

/** Types de niveaux du plus haut au plus bas, avec le nombre d'unités de chacun. */
export async function listerNiveaux(): Promise<Niveau[]> {
  return obtenirBase()
    .select({ id: niveaux.id, nom: niveaux.libelle, ordre: niveaux.ordre, estActif: niveaux.estActif, nombreUnites: count(departements.id) })
    .from(niveaux)
    .leftJoin(departements, eq(departements.niveauId, niveaux.id))
    .groupBy(niveaux.id)
    .orderBy(asc(niveaux.ordre));
}

export type ResultatNiveau = { ok: true; id: string } | { ok: false; erreur: "introuvable" | "trop" | "utilise" };

/** Crée un niveau (sans `id`), placé tout en bas, ou modifie son nom et son état. */
export async function enregistrerNiveau(id: string | null, { libelle, estActif }: DonneesNiveau): Promise<ResultatNiveau> {
  return obtenirBase().transaction(async (transaction) => {
    if (id) {
      const [modifie] = await transaction.update(niveaux).set({ libelle, estActif }).where(eq(niveaux.id, id)).returning({ id: niveaux.id });
      return modifie ? { ok: true, id } : { ok: false, erreur: "introuvable" };
    }
    const [{ total, dernier }] = await transaction.select({ total: count(), dernier: max(niveaux.ordre) }).from(niveaux);
    if (total >= NIVEAUX_MAX) return { ok: false, erreur: "trop" };
    const nouvelId = crypto.randomUUID();
    await transaction.insert(niveaux).values({ id: nouvelId, libelle, estActif, ordre: (dernier ?? 0) + 1 });
    return { ok: true, id: nouvelId };
  });
}

export type ResultatDeplacement = { ok: true; libelle: string } | { ok: false; erreur: "introuvable" | "rattachees" };

/** Échange la place d'un niveau avec son voisin ; refusé si des unités de ces deux niveaux sont rattachées entre elles. */
export async function deplacerNiveau(id: string, sens: "monter" | "descendre"): Promise<ResultatDeplacement> {
  return obtenirBase().transaction(async (transaction) => {
    const liste = await transaction.select({ id: niveaux.id, libelle: niveaux.libelle, ordre: niveaux.ordre }).from(niveaux).for("update");
    const niveau = liste.find((element) => element.id === id);
    const voisin = niveauVoisin(liste, id, sens);
    if (!niveau || !voisin) return { ok: false, erreur: "introuvable" };
    const unites = await transaction.select({ id: departements.id, parentId: departements.parentId, niveauId: departements.niveauId }).from(departements);
    if (!peutEchanger(unites, niveau.id, voisin.id)) return { ok: false, erreur: "rattachees" };
    // Une seule requête : l'unicité de l'ordre est vérifiée à la fin (contrainte différable).
    await transaction
      .update(niveaux)
      .set({ ordre: sql`CASE WHEN ${niveaux.id} = ${niveau.id} THEN ${voisin.ordre}::integer ELSE ${niveau.ordre}::integer END` })
      .where(inArray(niveaux.id, [niveau.id, voisin.id]));
    return { ok: true, libelle: niveau.libelle };
  });
}

/** Supprime un niveau et renvoie son nom (null s'il n'existe plus) ; refusé par la base si une unité l'utilise. */
export async function supprimerNiveauParId(id: string): Promise<string | null> {
  const [supprime] = await obtenirBase().delete(niveaux).where(eq(niveaux.id, id)).returning({ libelle: niveaux.libelle });
  return supprime?.libelle ?? null;
}
