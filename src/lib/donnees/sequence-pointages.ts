import "server-only";

import { and, gte, inArray, lt } from "drizzle-orm";
import { FUSEAU_HORAIRE, UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { jourEtMinuteLocaux } from "@/lib/metier/dates";
import { jourDeService } from "@/lib/metier/planning-jour";
import { controlerJournee, etatAutomatique, incoherence, type Incoherence, type PointageSequence, type RefusJournee } from "@/lib/metier/sequence-pointages";
import type { EtatDemande, EtatPointage } from "@/lib/validation/pointage";
import { obtenirBase } from "./base";
import { chargerPlanning, groupesDesEmployes } from "./planning";
import { employes, pointages } from "./schema";

/** Pointages des employés autour de `horodatage` (deux jours avant et après) et jour de service d'un instant. */
async function contexteService(employeIds: string[], horodatage: Date) {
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
  const serviceDe = (employe: (typeof concernes)[number]) => (instant: Date) => jourDeService(employe, jourEtMinuteLocaux(instant, FUSEAU_HORAIRE), planning).jour;
  return { concernes, lignes, serviceDe };
}

/**
 * Contrôle d'une journée saisie d'un coup pour un employé : tous les pointages dans la même journée
 * de service, puis `controlerJournee` avec les pointages déjà enregistrés ce jour-là.
 */
export async function controlerJourneeEmploye(employeId: string, nouveaux: { horodatage: Date; etat: string }[]): Promise<{ index: number; raison: RefusJournee | "autre_journee" } | null> {
  const { concernes, lignes, serviceDe } = await contexteService([employeId], nouveaux[0].horodatage);
  const employe = concernes.find((concerne) => concerne.id === employeId);
  if (!employe) return { index: 0, raison: "autre_journee" };
  const service = serviceDe(employe);
  const jour = service(nouveaux[0].horodatage);
  const autre = nouveaux.findIndex((nouveau) => service(nouveau.horodatage) !== jour);
  if (autre >= 0) return { index: autre, raison: "autre_journee" };
  const existants = lignes.filter((ligne) => service(ligne.horodatage) === jour).map((ligne) => ({ instant: ligne.horodatage.getTime(), etat: ligne.etat }));
  return controlerJournee(existants, nouveaux.map((nouveau) => ({ instant: nouveau.horodatage.getTime(), etat: nouveau.etat })));
}

/** Pointages de chaque employé dans la même journée de service que `horodatage` (nuit comprise). */
async function journeesDeService(employeIds: string[], horodatage: Date): Promise<Map<string, PointageSequence[]>> {
  const { concernes, lignes, serviceDe } = await contexteService(employeIds, horodatage);
  const journees = new Map<string, PointageSequence[]>();
  for (const employe of concernes) {
    const service = serviceDe(employe);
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
