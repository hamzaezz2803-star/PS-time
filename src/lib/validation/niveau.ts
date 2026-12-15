import { z } from "zod";
import { LONGUEUR_MAX_LIBELLE_NIVEAU } from "@/lib/constantes";
import { TEXTES_NIVEAUX } from "@/lib/textes/niveaux";
import type { Resultat } from "@/types";
import { caseCochee, lireTexte, nomObligatoire, premieresErreurs } from "./commun";

const { erreurs } = TEXTES_NIVEAUX;

const schemaNiveau = z.object({
  libelle: nomObligatoire(LONGUEUR_MAX_LIBELLE_NIVEAU, erreurs.libelleVide, erreurs.libelleTropLong),
  estActif: caseCochee,
});

export type DonneesNiveau = z.infer<typeof schemaNiveau>;

/** Valide le formulaire d'un type de niveau. */
export function validerNiveau(formulaire: FormData): Resultat<DonneesNiveau> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaNiveau.safeParse({ libelle: lireTexte(formulaire.get("libelle")), estActif: lireTexte(formulaire.get("estActif")) });
  if (analyse.success) return { ok: true, donnees: analyse.data };
  return { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}

/** Déplacement d'un niveau dans l'ordre : identifiant et sens, reçus du navigateur. */
export const schemaDeplacement = z.object({ id: z.uuid(), sens: z.enum(["monter", "descendre"]) });
