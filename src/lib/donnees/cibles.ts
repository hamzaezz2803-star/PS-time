import "server-only";

import { eq, type AnyColumn } from "drizzle-orm";
import { idsAncetres } from "@/lib/metier/arbre";
import type { Cible, SituationEmploye, TypeCible } from "@/lib/metier/ciblage";
import { obtenirBase } from "./base";
import { listerDepartements } from "./departements";
import { departements, employes, groupes } from "./schema";

/** Noms des trois sortes de cible, à joindre par leurs clés. */
export const colonnesCible = { prenom: employes.prenom, nomEmploye: employes.nom, matricule: employes.matricule, groupe: groupes.nom, departement: departements.nom };
export const jointuresCible = (table: { employeId: AnyColumn; groupeId: AnyColumn; departementId: AnyColumn }) => ({
  employe: eq(employes.id, table.employeId),
  groupe: eq(groupes.id, table.groupeId),
  departement: eq(departements.id, table.departementId),
});

type NomsCible = { prenom: string | null; nomEmploye: string | null; matricule: string | null; groupe: string | null; departement: string | null };

export function nommerCible(ligne: NomsCible): { typeCible: TypeCible; cible: string } {
  if (ligne.groupe !== null) return { typeCible: "groupe", cible: ligne.groupe };
  if (ligne.departement !== null) return { typeCible: "departement", cible: ligne.departement };
  return { typeCible: "employe", cible: `${ligne.prenom ?? ""} ${ligne.nomEmploye ?? ""} (${ligne.matricule ?? ""})`.trim() };
}

/** Groupe et départements (du sien au plus haut) d'un employé, ou null s'il n'existe plus. */
export async function lireSituationEmploye(employeId: string): Promise<SituationEmploye | null> {
  const [[employe], liste] = await Promise.all([
    obtenirBase().select({ groupeId: employes.groupeId, departementId: employes.departementId }).from(employes).where(eq(employes.id, employeId)).limit(1),
    listerDepartements(),
  ]);
  return employe ? { employeId, groupeId: employe.groupeId, departements: [employe.departementId, ...idsAncetres(liste, employe.departementId)] } : null;
}

/** Chaque élément (compteur ou badgeuse) avec chaque cible. */
export const croiser = <T>(ids: readonly string[], cibles: readonly Cible[], faire: (id: string, cible: Cible) => T): T[] => ids.flatMap((id) => cibles.map((cible) => faire(id, cible)));

/** Lignes par requête d'insertion (PostgreSQL : 65 535 valeurs au plus). */
export const LIGNES_PAR_INSERTION = 1000;
