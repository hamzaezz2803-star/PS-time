import "server-only";

import { and, asc, count, eq, gte, isNull, or } from "drizzle-orm";
import { FUSEAU_HORAIRE, LIMITE_DEPARTEMENTS } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { conflitDEtat } from "@/lib/metier/niveaux";
import type { Departement } from "@/types";
import { obtenirBase } from "./base";
import { departements, employes } from "./schema";

const colonnes = {
  id: departements.id,
  nom: departements.nom,
  parentId: departements.parentId,
  siteId: departements.siteId,
  code: departements.code,
  niveauId: departements.niveauId,
  responsableId: departements.responsableId,
  estActif: departements.estActif,
};

export type DonneesDepartement = Omit<Departement, "id" | "estActif">;

/** Employés en poste aujourd'hui (pas de fin d'emploi passée). */
const enPoste = () => or(isNull(employes.dateFinEmploi), gte(employes.dateFinEmploi, jourDansFuseau(new Date(), FUSEAU_HORAIRE)));

export async function listerDepartements(): Promise<Departement[]> {
  return obtenirBase()
    .select(colonnes)
    .from(departements)
    .orderBy(asc(departements.nom))
    .limit(LIMITE_DEPARTEMENTS);
}

export async function compterDepartements(): Promise<number> {
  const [resultat] = await obtenirBase().select({ total: count() }).from(departements);
  return resultat?.total ?? 0;
}

export async function insererDepartement(donnees: DonneesDepartement): Promise<string> {
  const id = crypto.randomUUID();
  await obtenirBase().insert(departements).values({ id, ...donnees });
  return id;
}

export async function mettreAJourDepartement(id: string, donnees: DonneesDepartement): Promise<void> {
  await obtenirBase().update(departements).set(donnees).where(eq(departements.id, id));
}

export async function supprimerDepartementParId(id: string): Promise<void> {
  await obtenirBase().delete(departements).where(eq(departements.id, id));
}

/** Identifiants des employés en poste : les seuls qui peuvent être responsables d'une unité. */
export async function listerIdsEmployesEnPoste(): Promise<string[]> {
  const lignes = await obtenirBase().select({ id: employes.id }).from(employes).where(enPoste());
  return lignes.map(({ id }) => id);
}

export type ResultatEtatUnite = { ok: true; nom: string } | { ok: false; erreur: "introuvable" | "enfants" | "employes" | "parent" };

/** Active ou désactive une unité, dans une transaction qui verrouille les unités (contrôles et écriture ensemble). */
export async function changerEtatDepartement(id: string, activer: boolean): Promise<ResultatEtatUnite> {
  return obtenirBase().transaction(async (transaction) => {
    const unites = await transaction.select(colonnes).from(departements).for("update");
    const unite = unites.find((element) => element.id === id);
    if (!unite) return { ok: false, erreur: "introuvable" };
    const [{ total }] = await transaction.select({ total: count() }).from(employes).where(and(eq(employes.departementId, id), enPoste()));
    const conflit = conflitDEtat(unites, id, activer, total);
    if (conflit) return { ok: false, erreur: conflit };
    await transaction.update(departements).set({ estActif: activer }).where(eq(departements.id, id));
    return { ok: true, nom: unite.nom };
  });
}
