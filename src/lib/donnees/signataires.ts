import "server-only";

import { and, asc, eq, exists, gte, isNull, lte, or, sql } from "drizzle-orm";
import { FUSEAU_HORAIRE, LIMITE_DEPARTEMENTS, LIMITE_UTILISATEURS, REMPLACEMENTS_MAX } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import type { Contexte, Validateur } from "@/lib/metier/demandes-conges";
import { peutAcceder, type Droits } from "@/lib/metier/droits";
import { signatairesDeLUnite, type UniteResponsable } from "@/lib/metier/hierarchie";
import { obtenirBase } from "./base";
import { autorisationsPages, departements, etapesCircuits, etapesDemandes, remplacements, utilisateurs } from "./schema";
import { listerResponsablesPossibles } from "./utilisateurs";

/** Arbre des unités et comptes d'administration : de quoi trouver les signataires de n'importe quel employé. */
export type Organisation = { unites: UniteResponsable[]; noms: ReadonlyMap<string, string>; comptesActifs: ReadonlySet<string> };

export async function lireOrganisation(): Promise<Organisation> {
  const [unites, comptes] = await Promise.all([
    obtenirBase().select({ id: departements.id, parentId: departements.parentId, responsableId: departements.responsableId }).from(departements).limit(LIMITE_DEPARTEMENTS),
    listerResponsablesPossibles(),
  ]);
  return {
    unites,
    noms: new Map(comptes.map(({ id, nom }) => [id, nom])),
    comptesActifs: new Set(comptes.filter(({ estActif }) => estActif).map(({ id }) => id)),
  };
}

export const contexteDeLUnite = ({ unites, comptesActifs }: Organisation, uniteId: string): Contexte => ({ signataires: signatairesDeLUnite(unites, uniteId, comptesActifs), comptesActifs });

/** Remplacement en cours aujourd'hui (Casablanca). */
const estAujourdhui = () => {
  const jour = jourDansFuseau(new Date(), FUSEAU_HORAIRE);
  return and(lte(remplacements.dateDebut, jour), gte(remplacements.dateFin, jour));
};

/** Remplacements de ce jour où ce compte signe pour un autre. */
const remplaceAujourdhui = (compteId: string) => and(eq(remplacements.remplacantId, compteId), estAujourdhui());

/** Compte connecté et personnes qu'il remplace aujourd'hui (comptes actifs seulement). */
export async function lireValidateur(utilisateur: Droits & { id: string }): Promise<Validateur> {
  const base = obtenirBase();
  const remplaces = await base
    .selectDistinct({
      id: utilisateurs.id,
      nom: utilisateurs.nom,
      estRh: sql<boolean>`(${utilisateurs.estSuperAdmin} OR ${exists(
        base.select({ id: autorisationsPages.id }).from(autorisationsPages).where(and(eq(autorisationsPages.utilisateurId, utilisateurs.id), eq(autorisationsPages.page, "validation_rh"))),
      )})`,
    })
    .from(remplacements)
    .innerJoin(utilisateurs, eq(utilisateurs.id, remplacements.titulaireId))
    .where(and(remplaceAujourdhui(utilisateur.id), eq(utilisateurs.estActif, true)))
    .orderBy(asc(utilisateurs.nom))
    .limit(REMPLACEMENTS_MAX);
  return { id: utilisateur.id, estSuperAdmin: utilisateur.estSuperAdmin, estRh: peutAcceder(utilisateur, "validation_rh"), remplaces };
}

/**
 * Vrai si ce compte peut avoir des demandes à signer sans page accordée : responsable d'une unité,
 * nommé dans un circuit ou une demande, ou remplaçant aujourd'hui (menu et page Validation des demandes).
 */
export async function estSignataire(compteId: string): Promise<boolean> {
  const base = obtenirBase();
  const [ligne] = await base
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(
      and(
        eq(utilisateurs.id, compteId),
        isNull(utilisateurs.employeId),
        or(
          exists(base.select({ id: departements.id }).from(departements).where(eq(departements.responsableId, compteId))),
          exists(base.select({ id: etapesCircuits.id }).from(etapesCircuits).where(eq(etapesCircuits.compteId, compteId))),
          exists(base.select({ id: etapesDemandes.id }).from(etapesDemandes).where(eq(etapesDemandes.compteId, compteId))),
          exists(base.select({ id: remplacements.id }).from(remplacements).where(remplaceAujourdhui(compteId))),
        ),
      ),
    );
  return ligne !== undefined;
}

/** Comptes actifs de la RH (droit Validation RH) ; s'il n'y en a aucun, les super administrateurs, qui peuvent tout signer. */
export async function listerComptesRh(): Promise<string[]> {
  const base = obtenirBase();
  const rh = await base
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .innerJoin(autorisationsPages, eq(autorisationsPages.utilisateurId, utilisateurs.id))
    .where(and(eq(autorisationsPages.page, "validation_rh"), eq(utilisateurs.estActif, true), isNull(utilisateurs.employeId)))
    .limit(LIMITE_UTILISATEURS);
  if (rh.length > 0) return rh.map(({ id }) => id);
  const superAdmins = await base.select({ id: utilisateurs.id }).from(utilisateurs).where(and(eq(utilisateurs.estSuperAdmin, true), eq(utilisateurs.estActif, true))).limit(LIMITE_UTILISATEURS);
  return superAdmins.map(({ id }) => id);
}

/** Remplacements d'aujourd'hui, entre comptes actifs. */
export async function listerRemplacementsDuJour(): Promise<{ titulaireId: string; remplacantId: string }[]> {
  return obtenirBase()
    .select({ titulaireId: remplacements.titulaireId, remplacantId: remplacements.remplacantId })
    .from(remplacements)
    .innerJoin(utilisateurs, eq(utilisateurs.id, remplacements.remplacantId))
    .where(and(estAujourdhui(), eq(utilisateurs.estActif, true)))
    .limit(LIMITE_UTILISATEURS);
}
