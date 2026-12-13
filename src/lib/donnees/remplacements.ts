import "server-only";

import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { FUSEAU_HORAIRE, REMPLACEMENTS_MAX } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import type { DonneesRemplacement } from "@/lib/validation/remplacement";
import type { Remplacement } from "@/types";
import { obtenirBase } from "./base";
import { remplacements, utilisateurs } from "./schema";

/** Remplacements en cours ou à venir de ce compte, dans l'ordre des dates. */
export async function listerMesRemplacements(titulaireId: string): Promise<Remplacement[]> {
  return obtenirBase()
    .select({ id: remplacements.id, nom: utilisateurs.nom, debut: remplacements.dateDebut, fin: remplacements.dateFin })
    .from(remplacements)
    .innerJoin(utilisateurs, eq(utilisateurs.id, remplacements.remplacantId))
    .where(and(eq(remplacements.titulaireId, titulaireId), gte(remplacements.dateFin, jourDansFuseau(new Date(), FUSEAU_HORAIRE))))
    .orderBy(asc(remplacements.dateDebut))
    .limit(REMPLACEMENTS_MAX);
}

export type ResultatRemplacement = { ok: true; nom: string } | { ok: false; erreur: "compte" | "chevauchement" | "trop" };

/**
 * Enregistre le remplaçant d'un compte. Un seul remplaçant à la fois : refusé si un autre
 * remplacement touche déjà ces jours (transaction qui verrouille le titulaire).
 */
export async function creerRemplacement(titulaireId: string, { remplacantId, debut, fin }: DonneesRemplacement): Promise<ResultatRemplacement> {
  return obtenirBase().transaction(async (transaction) => {
    await transaction.select({ id: utilisateurs.id }).from(utilisateurs).where(eq(utilisateurs.id, titulaireId)).for("update");
    // Compte d'administration actif, jamais soi-même ni un employé.
    const [remplacant] = await transaction
      .select({ nom: utilisateurs.nom })
      .from(utilisateurs)
      .where(and(eq(utilisateurs.id, remplacantId), eq(utilisateurs.estActif, true), isNull(utilisateurs.employeId)));
    if (!remplacant || remplacantId === titulaireId) return { ok: false, erreur: "compte" };
    const aVenir = await transaction
      .select({ debut: remplacements.dateDebut, fin: remplacements.dateFin })
      .from(remplacements)
      .where(and(eq(remplacements.titulaireId, titulaireId), gte(remplacements.dateFin, debut)))
      .limit(REMPLACEMENTS_MAX);
    if (aVenir.some((existant) => existant.debut <= fin)) return { ok: false, erreur: "chevauchement" };
    if (aVenir.length >= REMPLACEMENTS_MAX) return { ok: false, erreur: "trop" };
    await transaction.insert(remplacements).values({ titulaireId, remplacantId, dateDebut: debut, dateFin: fin });
    return { ok: true, nom: remplacant.nom };
  });
}

/** Retire un remplacement de ce compte (jamais celui d'un autre) ; null s'il n'existe plus. */
export async function supprimerRemplacement(titulaireId: string, id: string): Promise<{ nom: string } | null> {
  return obtenirBase().transaction(async (transaction) => {
    const [supprime] = await transaction
      .delete(remplacements)
      .where(and(eq(remplacements.id, id), eq(remplacements.titulaireId, titulaireId)))
      .returning({ remplacantId: remplacements.remplacantId });
    if (!supprime) return null;
    const [compte] = await transaction.select({ nom: utilisateurs.nom }).from(utilisateurs).where(eq(utilisateurs.id, supprime.remplacantId));
    return { nom: compte?.nom ?? "" };
  });
}
