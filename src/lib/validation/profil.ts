import { z } from "zod";
import { LONGUEUR_MAX_EMAIL, LONGUEUR_MAX_NOM_UTILISATEUR } from "@/lib/constantes";
import { normaliserTelephone } from "@/lib/metier/employes";
import { TEXTES_PROFIL } from "@/lib/textes/profil";
import type { Resultat } from "@/types";
import { lireChamps, nomObligatoire, premieresErreurs, texteFacultatif } from "./commun";

const { erreurs } = TEXTES_PROFIL;

export const CHAMPS_PROFIL = ["nom", "email", "telephone"] as const;
export type ChampProfil = (typeof CHAMPS_PROFIL)[number];

const schemaProfil = z.object({
  nom: nomObligatoire(LONGUEUR_MAX_NOM_UTILISATEUR, erreurs.nomVide, erreurs.nomTropLong),
  email: texteFacultatif.pipe(
    z
      .email({ error: erreurs.emailInvalide })
      .max(LONGUEUR_MAX_EMAIL, { error: erreurs.emailInvalide })
      .transform((valeur) => valeur.toLowerCase())
      .nullable(),
  ),
  telephone: texteFacultatif.transform((valeur, contexte) => {
    if (valeur === null) return null;
    const numero = normaliserTelephone(valeur);
    if (numero === null) contexte.addIssue({ code: "custom", message: erreurs.telephoneInvalide });
    return numero;
  }),
});

export type DonneesProfil = z.infer<typeof schemaProfil>;

/** Informations envoyées par le formulaire Mon profil : nom obligatoire, e-mail et téléphone facultatifs. */
export function validerProfil(formulaire: FormData): Resultat<DonneesProfil> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaProfil.safeParse(lireChamps(formulaire, CHAMPS_PROFIL));
  if (analyse.success) return { ok: true, donnees: analyse.data };
  return { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}
