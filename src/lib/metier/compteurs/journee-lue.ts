/**
 * Présences et plages d'une journée de service, telles que PRES et ABSENCE les lisent.
 * Fonctions pures, testées dans journee-lue.test.ts.
 */
import type { JourneeLue } from "../formules/plages.ts";
import type { Presence } from "./temps.ts";
import { evenementsDeLaJournee } from "./variables-evenements.ts";
import { plagesPrevues, presencesDuJour, type JourService } from "./variables.ts";

/** Présences pointées, ou plages fixes d'un profil non badgé (sauf un jour d'absence). */
function presencesComptees(journee: JourService): Presence[] | null {
  if (!journee.horaire || journee.horaire.estBadge) return presencesDuJour(journee);
  const { retenu } = evenementsDeLaJournee({ jour: journee.jour, dureePrevue: null, aPointe: journee.pointages.length > 0, estRepos: false, evenements: journee.evenements ?? [] });
  if (retenu?.type === "absence") return null;
  return plagesPrevues(journee.horaire).filter((plage) => plage.type === "fixe").map(({ debut, fin }) => ({ debut, fin }));
}

/** Une absence n'est sûre qu'une fois la journée finie ; sans aucun pointage, l'employé est absent. */
export function journeeLue(journee: JourService): JourneeLue {
  const presences = presencesComptees(journee);
  const finales = presences ?? (journee.pointages.length === 0 ? [] : null);
  return { presences, presencesFinales: journee.estHorsDecompte ? null : finales, plages: journee.horaire ? plagesPrevues(journee.horaire) : [] };
}
