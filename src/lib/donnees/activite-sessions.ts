import "server-only";

import { and, eq, gt, isNull, lt, max, or, sql } from "drizzle-orm";
import { ACTIVITE_NOTEE_SECONDES } from "@/lib/constantes";
import { obtenirBase } from "./base";
import { sessions } from "./schema";

/**
 * Note qu'une session vient de servir (point « en ligne » de la liste des utilisateurs).
 * Une seule écriture par minute au plus ; un échec n'empêche jamais la requête.
 */
export async function noterActiviteSession(sessionId: string): Promise<void> {
  try {
    await obtenirBase()
      .update(sessions)
      .set({ derniereActiviteLe: sql`now()` })
      .where(
        and(
          eq(sessions.id, sessionId),
          or(isNull(sessions.derniereActiviteLe), lt(sessions.derniereActiviteLe, sql`now() - make_interval(secs => ${ACTIVITE_NOTEE_SECONDES})`)),
        ),
      );
  } catch (erreur) {
    console.error("Échec de l'enregistrement de l'activité d'une session", { type: erreur instanceof Error ? erreur.name : "inconnu" });
  }
}

/** Dernière activité de chaque compte, sur ses sessions encore valables. */
export async function lireDernieresActivites(): Promise<Map<string, Date>> {
  const lignes = await obtenirBase()
    .select({ utilisateurId: sessions.utilisateurId, derniere: max(sessions.derniereActiviteLe) })
    .from(sessions)
    .where(gt(sessions.expireLe, sql`now()`))
    .groupBy(sessions.utilisateurId);
  return new Map(lignes.flatMap(({ utilisateurId, derniere }) => (derniere ? [[utilisateurId, derniere] as const] : [])));
}
