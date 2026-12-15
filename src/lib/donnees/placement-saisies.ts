import "server-only";

import { and, gte, inArray, lt } from "drizzle-orm";
import { UN_JOUR_MILLISECONDES } from "@/lib/constantes";
import { horaireDuProfil } from "@/lib/metier/compteurs/variables";
import { placerDansLaJournee, type SaisieAPlacer, type SaisieEvenement } from "@/lib/metier/evenements";
import { planningDuJour } from "@/lib/metier/planning-jour";
import { obtenirBase } from "./base";
import { chargerHoraireDynamique } from "./horaire-dynamique";
import { chargerPlanning, groupesDesEmployes } from "./planning";
import { pointages } from "./schema";

/** Place une demi-journée ou quelques heures au début de l'horaire prévu de chaque employé ce jour-là. */
export async function placerSaisie(employeIds: string[], saisie: SaisieAPlacer): Promise<Map<string, SaisieEvenement>> {
  if (!saisie.estAPlacer) return new Map(employeIds.map((id) => [id, saisie]));
  const minuit = Date.parse(`${saisie.debut}T00:00:00Z`);
  const [employes, pointagesProches] = await Promise.all([
    groupesDesEmployes(employeIds),
    // Un jour de marge de chaque côté pour le fuseau : le premier pointage choisit l'horaire dynamique.
    obtenirBase()
      .select({ employeId: pointages.employeId, horodatage: pointages.horodatage })
      .from(pointages)
      .where(
        and(
          inArray(pointages.employeId, employeIds),
          gte(pointages.horodatage, new Date(minuit - UN_JOUR_MILLISECONDES)),
          lt(pointages.horodatage, new Date(minuit + 2 * UN_JOUR_MILLISECONDES)),
        ),
      ),
  ]);
  const [planning, horaireDynamique] = await Promise.all([chargerPlanning(employes), chargerHoraireDynamique(pointagesProches)]);
  return new Map(
    employes.map((employe) => {
      const prevu = planningDuJour(employe, saisie.debut, { ...planning, horaireDynamique });
      return [employe.id, placerDansLaJournee(saisie, prevu.type === "travail" ? horaireDuProfil(prevu.profil) : null)];
    }),
  );
}
