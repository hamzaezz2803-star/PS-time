import { z } from "zod";
import { LONGUEUR_MAX_NOM_DEPARTEMENT } from "@/lib/constantes";
import { TEXTES_DEPARTEMENTS } from "@/lib/textes/departements";
import type { EtatFormulaireDepartement, Resultat } from "@/types";
import { premieresErreurs } from "./commun";
import { siteFacultatif } from "./site";

const { erreurs } = TEXTES_DEPARTEMENTS;

const schemaDepartement = z.object({
  id: z.uuid().optional(),
  // Espaces multiples réduits à un seul : « Production   A » = « Production A ».
  nom: z
    .string()
    .transform((valeur) => valeur.replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(1, { error: erreurs.nomVide })
        .max(LONGUEUR_MAX_NOM_DEPARTEMENT, { error: erreurs.nomTropLong }),
    ),
  // Code en majuscules, même format que la contrainte de la base.
  code: z
    .string()
    .transform((valeur) => valeur.trim().toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, { error: erreurs.codeInvalide })),
  niveauId: z.uuid({ error: erreurs.niveauVide }),
  responsableId: z
    .string()
    .transform((valeur) => (valeur === "" ? null : valeur))
    .pipe(z.uuid({ error: erreurs.responsableIntrouvable }).nullable()),
  // Valeur vide du menu déroulant = tout en haut (pas de parent).
  parentId: z
    .string()
    .transform((valeur) => (valeur === "" ? null : valeur))
    .pipe(z.uuid({ error: erreurs.parentIntrouvable }).nullable()),
  siteId: siteFacultatif,
});

export type DonneesDepartement = z.infer<typeof schemaDepartement>;

const lireTexte = (valeur: unknown) => (typeof valeur === "string" ? valeur : "");

/** Valide le formulaire de création ou de modification d'une unité. */
export function validerDepartement(
  formulaire: FormData,
): Resultat<DonneesDepartement> & Pick<EtatFormulaireDepartement, "erreursChamps"> {
  const id = lireTexte(formulaire.get("id"));
  const analyse = schemaDepartement.safeParse({
    id: id === "" ? undefined : id,
    code: lireTexte(formulaire.get("code")),
    nom: lireTexte(formulaire.get("nom")),
    niveauId: lireTexte(formulaire.get("niveauId")),
    responsableId: lireTexte(formulaire.get("responsableId")),
    parentId: lireTexte(formulaire.get("parentId")),
    siteId: lireTexte(formulaire.get("siteId")),
  });

  if (analyse.success) return { ok: true, donnees: analyse.data };

  return { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}
