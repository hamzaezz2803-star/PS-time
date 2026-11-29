import "server-only";

import { and, asc, eq, gte, lte } from "drizzle-orm";
import { feriesNationaux } from "@/lib/metier/jours-feries";
import { obtenirBase } from "./base";
import { joursFeries } from "./schema";

export type JourFerie = { id: string; jour: string; nom: string };

/** Jours fériés d'une année, dans l'ordre du calendrier. */
export async function listerJoursFeries(annee: number): Promise<JourFerie[]> {
  return obtenirBase()
    .select({ id: joursFeries.id, jour: joursFeries.jour, nom: joursFeries.nom })
    .from(joursFeries)
    .where(and(gte(joursFeries.jour, `${annee}-01-01`), lte(joursFeries.jour, `${annee}-12-31`)))
    .orderBy(asc(joursFeries.jour));
}

/** Tous les jours fériés (une vingtaine par an), pour le planning : jour vers nom. */
export async function carteJoursFeries(): Promise<Map<string, string>> {
  const lignes = await obtenirBase().select({ jour: joursFeries.jour, nom: joursFeries.nom }).from(joursFeries);
  return new Map(lignes.map((ligne) => [ligne.jour, ligne.nom]));
}

/** Crée (sans `id`) ou modifie un jour férié ; renvoie son identifiant, ou null s'il n'existe plus. */
export async function enregistrerJourFerie(id: string | null, donnees: { jour: string; nom: string }): Promise<string | null> {
  const base = obtenirBase();
  if (!id) {
    const [cree] = await base.insert(joursFeries).values(donnees).returning({ id: joursFeries.id });
    return cree?.id ?? null;
  }
  const [modifie] = await base.update(joursFeries).set(donnees).where(eq(joursFeries.id, id)).returning({ id: joursFeries.id });
  return modifie?.id ?? null;
}

export async function supprimerJourFerieParId(id: string): Promise<string | null> {
  const [supprime] = await obtenirBase().delete(joursFeries).where(eq(joursFeries.id, id)).returning({ nom: joursFeries.nom });
  return supprime?.nom ?? null;
}

/** Ajoute les fêtes nationales de l'année qui manquent (un jour déjà saisi est gardé) ; renvoie le nombre ajouté. */
export async function ajouterFeriesNationaux(annee: number): Promise<number> {
  const ajoutes = await obtenirBase().insert(joursFeries).values(feriesNationaux(annee)).onConflictDoNothing({ target: joursFeries.jour }).returning({ id: joursFeries.id });
  return ajoutes.length;
}
