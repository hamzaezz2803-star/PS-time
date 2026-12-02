import "server-only";

import { and, eq, gte, lte, ne } from "drizzle-orm";
import { periodeDeplacee, type Periode } from "@/lib/metier/deplacement-evenement";
import { saisiesSeChevauchent } from "@/lib/metier/evenements";
import { obtenirBase } from "./base";
import { employes, evenements, evenementsEmployes } from "./schema";

export type ResultatDeplacement =
  | { ok: true; employeId: string; employeNom: string; code: string; evenementNom: string; avant: Periode; apres: Periode }
  | { ok: false; erreur: "introuvable" | "en_heures" | "dates" | "chevauchement" };

/**
 * Décale toute la saisie d'événement prise le jour `depuis` pour qu'elle passe par `vers`, dans
 * une transaction qui verrouille l'employé (comme la saisie) : refusée si elle chevaucherait une
 * autre saisie du même événement. Seules les saisies en journées entières se déplacent.
 */
export async function deplacerSaisieEvenement(saisieId: string, depuis: string, vers: string): Promise<ResultatDeplacement> {
  return obtenirBase().transaction(async (transaction) => {
    const [saisie] = await transaction
      .select({
        employeId: evenementsEmployes.employeId,
        evenementId: evenementsEmployes.evenementId,
        debut: evenementsEmployes.dateDebut,
        fin: evenementsEmployes.dateFin,
        debutMinutes: evenementsEmployes.debutMinutes,
        code: evenements.code,
        evenementNom: evenements.nom,
      })
      .from(evenementsEmployes)
      .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
      .where(eq(evenementsEmployes.id, saisieId));
    if (!saisie) return { ok: false, erreur: "introuvable" };
    if (saisie.debutMinutes !== null) return { ok: false, erreur: "en_heures" };

    const [employe] = await transaction.select({ prenom: employes.prenom, nom: employes.nom }).from(employes).where(eq(employes.id, saisie.employeId)).for("update");
    if (!employe) return { ok: false, erreur: "introuvable" };

    const avant = { debut: saisie.debut, fin: saisie.fin };
    const apres = periodeDeplacee(avant, depuis, vers);
    if (!apres) return { ok: false, erreur: "dates" };

    const voisines = await transaction
      .select({ debut: evenementsEmployes.dateDebut, fin: evenementsEmployes.dateFin, debutMinutes: evenementsEmployes.debutMinutes, finMinutes: evenementsEmployes.finMinutes })
      .from(evenementsEmployes)
      .where(
        and(
          eq(evenementsEmployes.employeId, saisie.employeId),
          eq(evenementsEmployes.evenementId, saisie.evenementId),
          ne(evenementsEmployes.id, saisieId),
          lte(evenementsEmployes.dateDebut, apres.fin),
          gte(evenementsEmployes.dateFin, apres.debut),
        ),
      );
    const nouvelle = { ...apres, debutMinutes: null, finMinutes: null };
    if (voisines.some((voisine) => saisiesSeChevauchent(voisine, nouvelle))) return { ok: false, erreur: "chevauchement" };

    await transaction.update(evenementsEmployes).set({ dateDebut: apres.debut, dateFin: apres.fin }).where(eq(evenementsEmployes.id, saisieId));
    return { ok: true, employeId: saisie.employeId, employeNom: `${employe.prenom} ${employe.nom}`, code: saisie.code, evenementNom: saisie.evenementNom, avant, apres };
  });
}
