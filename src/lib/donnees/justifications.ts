import "server-only";

import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { teinteDuJour } from "@/lib/metier/couleurs-planning";
import { jourDansFuseau } from "@/lib/metier/dates";
import { lireEffet } from "@/lib/metier/evenements";
import type { EvenementPlanningBarre } from "@/types";
import { obtenirBase } from "./base";
import { lireCouleursPlanning } from "./couleurs-planning";
import { employesAuSoldeInsuffisant } from "./droits-conges-soldes";
import { employes, evenements, evenementsEmployes } from "./schema";

/** Événements proposés dans la barre du Planning : tous ceux créés dans Présence > Événements. */
export async function listerEvenementsAffectables(): Promise<EvenementPlanningBarre[]> {
  const [lignes, couleurs] = await Promise.all([
    obtenirBase().select({ id: evenements.id, code: evenements.code, nom: evenements.nom, type: evenements.type, effet: evenements.effet }).from(evenements).orderBy(asc(evenements.code)),
    lireCouleursPlanning(),
  ]);
  return lignes.map(({ type, ...ligne }) => ({
    ...ligne,
    effet: lireEffet(ligne.effet),
    teinte: teinteDuJour({ evenement: { code: ligne.code, type: type === "presence" ? "presence" : "absence" }, profilCode: null, estSansPlanning: false }, couleurs),
  }));
}

type Affectation = { employeId: string; evenementId: string; jour: string; saisiPar: string };

export type ResultatAffectation =
  | { ok: true; employeNom: string; code: string; evenementNom: string }
  | { ok: false; erreur: "evenement" | "employe" | "deja_saisi" | "solde_insuffisant" };

/**
 * Affecte un événement à une journée d'un employé depuis le Planning : une saisie d'un jour
 * marquée « justification », qui remplace celle déjà posée ce jour-là (le dernier dépôt
 * l'emporte). Transaction qui verrouille l'employé.
 */
export async function affecterEvenementAuJour({ employeId, evenementId, jour, saisiPar }: Affectation): Promise<ResultatAffectation> {
  return obtenirBase().transaction(async (transaction) => {
    const [evenement] = await transaction
      .select({ code: evenements.code, nom: evenements.nom })
      .from(evenements)
      .where(eq(evenements.id, evenementId));
    // Tout événement créé peut justifier une journée entière, quelle que soit son unité de saisie.
    if (!evenement) return { ok: false, erreur: "evenement" };

    const [employe] = await transaction.select({ prenom: employes.prenom, nom: employes.nom }).from(employes).where(eq(employes.id, employeId)).for("update");
    if (!employe) return { ok: false, erreur: "employe" };

    // Le même événement déjà saisi en journées ce jour-là : rien à justifier de plus.
    const [dejaSaisi] = await transaction
      .select({ id: evenementsEmployes.id })
      .from(evenementsEmployes)
      .where(
        and(
          eq(evenementsEmployes.employeId, employeId),
          eq(evenementsEmployes.evenementId, evenementId),
          eq(evenementsEmployes.estJustification, false),
          isNull(evenementsEmployes.debutMinutes),
          lte(evenementsEmployes.dateDebut, jour),
          gte(evenementsEmployes.dateFin, jour),
        ),
      )
      .limit(1);
    if (dejaSaisi) return { ok: false, erreur: "deja_saisi" };

    const saisie = { debut: jour, fin: jour, debutMinutes: null, finMinutes: null };
    const insuffisant = await employesAuSoldeInsuffisant([employeId], evenementId, saisie, jourDansFuseau(new Date(), FUSEAU_HORAIRE), true);
    if (insuffisant.length > 0) return { ok: false, erreur: "solde_insuffisant" };

    await transaction.delete(evenementsEmployes).where(and(eq(evenementsEmployes.employeId, employeId), eq(evenementsEmployes.dateDebut, jour), eq(evenementsEmployes.estJustification, true)));
    await transaction.insert(evenementsEmployes).values({ id: crypto.randomUUID(), employeId, evenementId, dateDebut: jour, dateFin: jour, estJustification: true, saisiPar });
    return { ok: true, employeNom: `${employe.prenom} ${employe.nom}`, code: evenement.code, evenementNom: evenement.nom };
  });
}

export type JustificationRetiree = { employeId: string; employeNom: string; code: string; jour: string };

/** Retire une justification posée depuis le Planning (jamais une autre saisie). Null si elle n'existe plus. */
export async function retirerJustification(saisieId: string): Promise<JustificationRetiree | null> {
  return obtenirBase().transaction(async (transaction) => {
    const [ligne] = await transaction
      .select({ employeId: evenementsEmployes.employeId, jour: evenementsEmployes.dateDebut, code: evenements.code, prenom: employes.prenom, nom: employes.nom })
      .from(evenementsEmployes)
      .innerJoin(evenements, eq(evenements.id, evenementsEmployes.evenementId))
      .innerJoin(employes, eq(employes.id, evenementsEmployes.employeId))
      .where(and(eq(evenementsEmployes.id, saisieId), eq(evenementsEmployes.estJustification, true)))
      .for("update", { of: evenementsEmployes });
    if (!ligne) return null;
    await transaction.delete(evenementsEmployes).where(eq(evenementsEmployes.id, saisieId));
    return { employeId: ligne.employeId, employeNom: `${ligne.prenom} ${ligne.nom}`, code: ligne.code, jour: ligne.jour };
  });
}
