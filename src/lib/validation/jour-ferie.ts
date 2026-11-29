import { z } from "zod";
import { LONGUEUR_MAX_NOM_FERIE } from "@/lib/constantes";
import { estJourValide } from "@/lib/metier/calendrier";
import { TEXTES_JOURS_FERIES } from "@/lib/textes/jours-feries";
import type { Resultat } from "@/types";
import { lireTexte, nomObligatoire, premieresErreurs } from "./commun";

const { erreurs } = TEXTES_JOURS_FERIES;

const schemaJourFerie = z.object({
  jour: z.string().refine(estJourValide, { error: erreurs.jourInvalide }),
  nom: nomObligatoire(LONGUEUR_MAX_NOM_FERIE, erreurs.nomVide, erreurs.nomTropLong),
});

export type DonneesJourFerie = z.infer<typeof schemaJourFerie>;

/** Valide le formulaire d'un jour férié : date réelle et nom. */
export function validerJourFerie(formulaire: FormData): Resultat<DonneesJourFerie> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaJourFerie.safeParse({ jour: lireTexte(formulaire.get("jour")), nom: lireTexte(formulaire.get("nom")) });
  if (analyse.success) return { ok: true, donnees: analyse.data };
  return { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}
