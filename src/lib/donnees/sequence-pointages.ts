import "server-only";

import { and, gte, inArray, lt } from "drizzle-orm";
import { FUSEAU_HORAIRE, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { jourEtMinuteLocaux } from "@/lib/metier/dates";
import { jourDeService } from "@/lib/metier/planning-jour";
import { etatAutomatique, incoherence, type Incoherence, type PointageSequence } from "@/lib/metier/sequence-pointages";
import type { EtatDemande, EtatPointage } from "@/lib/validation/pointage";
import { obtenirBase } from "./base";
import { chargerPlanning, groupesDesEmployes } from "./planning";
import { employes, pointages } from "./schema";

/** Pointages de chaque employé dans la même journée de service que `horodatage` (nuit comprise). */
async function journeesDeService(employeIds: string[], horodatage: Date): Promise<Map<string, PointageSequence[]>> {
  const concernes = await groupesDesEmployes(employeIds);
  const planning = await chargerPlanning(concernes);
  const lignes = await obtenirBase()
    .select({ employeId: pointages.employeId, horodatage: pointages.horodatage, etat: pointages.etat })
    .from(pointages)
    .where(
      and(
        inArray(pointages.employeId, employeIds),
        gte(pointages.horodatage, new Date(horodatage.getTime() - 2 * UN_JOUR_MILLISECONDES)),
        lt(pointages.horodatage, new Date(horodatage.getTime() + 2 * UN_JOUR_MILLISECONDES)),
      ),
    );
  const journees = new Map<string, PointageSequence[]>();
  for (const employe of concernes) {
    const service = (instant: Date) => jourDeService(employe, jourEtMinuteLocaux(instant, FUSEAU_HORAIRE), planning).jour;
    const jour = service(horodatage);
    journees.set(
      employe.id,
      lignes.filter((ligne) => ligne.employeId === employe.id && service(ligne.horodatage) === jour).map((ligne) => ({ instant: ligne.horodatage.getTime(), etat: ligne.etat })),
    );
  }
  return journees;
}

export type EtatsDecides = { ok: true; parEtat: Map<EtatPointage, string[]> } | { ok: false; raison: Incoherence; noms: string[] };

/**
 * État enregistré pour chaque employé : celui demandé, ou Entrée / Sortie d'après son pointage
 * précédent de la journée (« auto »). Refusé si une entrée ou une sortie crée deux entrées ou deux
 * sorties de suite, ou une sortie sans entrée (employés nommés).
 */
export async function deciderEtats(employeIds: string[], horodatage: Date, demande: EtatDemande): Promise<EtatsDecides> {
  const journees = demande === "auto" || demande === "entree" || demande === "sortie" ? await journeesDeService(employeIds, horodatage) : new Map<string, PointageSequence[]>();
  const parEtat = new Map<EtatPointage, string[]>();
  const refus: { id: string; raison: Incoherence }[] = [];
  for (const employeId of employeIds) {
    const journee = journees.get(employeId) ?? [];
    const instant = horodatage.getTime();
    // Le même pointage déjà enregistré est ignoré ensuite comme doublon, jamais refusé.
    const autres = journee.filter((pointage) => pointage.instant !== instant);
    const etat: EtatPointage = demande === "auto" ? etatAutomatique(autres, instant) : demande;
    const raison = incoherence(autres, { instant, etat });
    if (raison) refus.push({ id: employeId, raison });
    else parEtat.set(etat, [...(parEtat.get(etat) ?? []), employeId]);
  }
  if (refus.length === 0) return { ok: true, parEtat };
  const noms = await obtenirBase()
    .select({ prenom: employes.prenom, nom: employes.nom })
    .from(employes)
    .where(inArray(employes.id, refus.map((refuse) => refuse.id)));
  return { ok: false, raison: refus[0].raison, noms: noms.map(({ prenom, nom }) => `${prenom} ${nom}`) };
}
