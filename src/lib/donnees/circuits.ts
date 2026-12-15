import "server-only";

import { and, asc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { LIMITE_CIRCUITS } from "@/lib/constantes";
import { estCircuitParDefaut, type EtapeCircuit, type TypeSignataire } from "@/lib/metier/circuits";
import type { DonneesCircuit } from "@/lib/validation/circuit";
import type { CircuitValidation } from "@/types";
import { obtenirBase } from "./base";
import { circuitsValidation, departements, etapesCircuits, evenements, utilisateurs } from "./schema";

/** Circuits avec leurs étapes dans l'ordre des signatures : toutes les unités d'abord, puis par unité et par événement. */
export async function listerCircuits(): Promise<CircuitValidation[]> {
  const base = obtenirBase();
  const circuits = await base
    .select({
      id: circuitsValidation.id,
      departementId: circuitsValidation.departementId,
      evenementId: circuitsValidation.evenementId,
      unite: departements.nom,
      evenementCode: evenements.code,
      evenementNom: evenements.nom,
    })
    .from(circuitsValidation)
    .leftJoin(departements, eq(departements.id, circuitsValidation.departementId))
    .leftJoin(evenements, eq(evenements.id, circuitsValidation.evenementId))
    .limit(LIMITE_CIRCUITS);
  if (circuits.length === 0) return [];
  const etapes = await base
    .select({ circuitId: etapesCircuits.circuitId, signataire: etapesCircuits.signataire, compteId: etapesCircuits.compteId, estObligatoire: etapesCircuits.estObligatoire })
    .from(etapesCircuits)
    .where(inArray(etapesCircuits.circuitId, circuits.map(({ id }) => id)))
    .orderBy(asc(etapesCircuits.ordre));
  const parCircuit = new Map<string, EtapeCircuit[]>();
  for (const { circuitId, signataire, ...etape } of etapes) {
    // La base n'accepte que les signataires connus (contrainte etapes_circuits_signataire_valide).
    parCircuit.set(circuitId, [...(parCircuit.get(circuitId) ?? []), { ...etape, signataire: signataire as TypeSignataire }]);
  }
  return circuits
    .map((circuit) => ({ ...circuit, etapes: parCircuit.get(circuit.id) ?? [] }))
    .sort((a, b) => (a.unite ?? "").localeCompare(b.unite ?? "", "fr") || (a.evenementCode ?? "").localeCompare(b.evenementCode ?? "", "fr"));
}

export type ResultatCircuit = { ok: true; id: string } | { ok: false; erreur: "introuvable" | "compte" | "trop" };

/** Crée un circuit (sans `id`) ou le modifie, avec ses étapes. Le circuit par défaut garde sa portée. */
export async function enregistrerCircuit(id: string | null, { departementId, evenementId, etapes }: DonneesCircuit): Promise<ResultatCircuit> {
  return obtenirBase().transaction(async (transaction) => {
    const comptes = etapes.flatMap(({ compteId }) => (compteId ? [compteId] : []));
    if (comptes.length > 0) {
      // Comptes d'administration seulement : un employé n'a pas accès aux validations.
      const connus = await transaction.select({ id: utilisateurs.id }).from(utilisateurs).where(and(inArray(utilisateurs.id, comptes), isNull(utilisateurs.employeId)));
      if (connus.length < comptes.length) return { ok: false, erreur: "compte" };
    }
    const circuitId = id ?? crypto.randomUUID();
    if (id) {
      const [actuel] = await transaction
        .select({ departementId: circuitsValidation.departementId, evenementId: circuitsValidation.evenementId })
        .from(circuitsValidation)
        .where(eq(circuitsValidation.id, id))
        .for("update");
      if (!actuel) return { ok: false, erreur: "introuvable" };
      if (!estCircuitParDefaut(actuel)) await transaction.update(circuitsValidation).set({ departementId, evenementId }).where(eq(circuitsValidation.id, id));
      await transaction.delete(etapesCircuits).where(eq(etapesCircuits.circuitId, id));
    } else {
      if ((await transaction.$count(circuitsValidation)) >= LIMITE_CIRCUITS) return { ok: false, erreur: "trop" };
      await transaction.insert(circuitsValidation).values({ id: circuitId, departementId, evenementId });
    }
    await transaction.insert(etapesCircuits).values(etapes.map((etape, rang) => ({ ...etape, circuitId, ordre: rang + 1 })));
    return { ok: true, id: circuitId };
  });
}

/** Supprime un circuit (jamais celui par défaut) ; faux s'il n'existe plus. */
export async function supprimerCircuitParId(id: string): Promise<boolean> {
  const supprimes = await obtenirBase()
    .delete(circuitsValidation)
    .where(and(eq(circuitsValidation.id, id), or(isNotNull(circuitsValidation.departementId), isNotNull(circuitsValidation.evenementId))))
    .returning({ id: circuitsValidation.id });
  return supprimes.length > 0;
}
