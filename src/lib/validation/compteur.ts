import { z } from "zod";
import { REMISES_CUMUL, FORMULE_LONGUEUR_MAX, LONGUEUR_MAX_DESCRIPTION_COMPTEUR, LONGUEUR_MAX_LIBELLE_COMPTEUR } from "@/lib/constantes";
import { UNITES_COMPTEUR, type UniteCompteur } from "@/lib/metier/compteurs/format";
import type { RemiseCumul } from "@/lib/metier/compteurs/periodes";
import { variablesPour } from "@/lib/metier/compteurs/variables";
import { AUCUN_CODE, type CodesCompteurs } from "@/lib/metier/compteurs/variables-evenements";
import { compilerFormule } from "@/lib/metier/formules/formule";
import { messageErreurFormule } from "@/lib/textes/formules";
import { TEXTES_COMPTEURS } from "@/lib/textes/compteurs";
import type { Resultat } from "@/types";
import { lireTexte, nomObligatoire, premieresErreurs, texteFacultatif } from "./commun";

const { erreurs } = TEXTES_COMPTEURS;

export const FORMAT_CODE_COMPTEUR = /^[A-Z0-9][A-Z0-9_-]{0,29}$/;

const schemaCompteur = z.object({
  code: z.string().trim().toUpperCase().regex(FORMAT_CODE_COMPTEUR, { error: erreurs.codeInvalide }),
  libelle: nomObligatoire(LONGUEUR_MAX_LIBELLE_COMPTEUR, erreurs.libelleVide, erreurs.libelleTropLong),
  remiseCumul: z.enum(REMISES_CUMUL, { error: erreurs.remiseInvalide }),
  departDroit: texteFacultatif,
  unite: z.enum(UNITES_COMPTEUR, { error: erreurs.uniteInvalide }),
  description: texteFacultatif.pipe(z.string().max(LONGUEUR_MAX_DESCRIPTION_COMPTEUR, { error: erreurs.descriptionTropLongue }).nullable()),
  formule: z.string().max(FORMULE_LONGUEUR_MAX),
  estActif: z.boolean(),
});

export type DonneesCompteur = {
  code: string;
  libelle: string;
  remiseCumul: RemiseCumul;
  departDroit: string | null;
  unite: UniteCompteur;
  description: string | null;
  formule: string;
  estActif: boolean;
};

/** Erreur de la formule (variables des événements de l'installation comprises), ou null si elle est valide. */
export function erreurFormule(formule: string, codes: CodesCompteurs = AUCUN_CODE): string | null {
  const resultat = compilerFormule(formule, variablesPour(codes));
  return resultat.ok ? null : messageErreurFormule(resultat.erreur, formule);
}

/** Le départ du cumul doit être un événement soumis aux droits aux congés (ou rien). */
export const erreurDepart = (departDroit: string | null, codes: CodesCompteurs): string | null =>
  departDroit === null || codes.droits.includes(departDroit) ? null : erreurs.departInvalide;

/** Valide le formulaire d'un compteur, formule et départ du cumul compris. */
export function validerCompteur(formulaire: FormData, codes: CodesCompteurs): Resultat<DonneesCompteur> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaCompteur.safeParse({
    code: lireTexte(formulaire.get("code")),
    libelle: lireTexte(formulaire.get("libelle")),
    remiseCumul: lireTexte(formulaire.get("remiseCumul")),
    departDroit: lireTexte(formulaire.get("departDroit")),
    unite: lireTexte(formulaire.get("unite")),
    description: lireTexte(formulaire.get("description")),
    formule: lireTexte(formulaire.get("formule")).replace(/\r\n?/g, "\n"),
    estActif: formulaire.get("estActif") === "oui",
  });
  if (!analyse.success) return { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };

  // Un cumul parti d'un droit suit la période du droit : la remise à zéro n'a plus de sens (ANNEE).
  const donnees = { ...analyse.data, formule: analyse.data.formule.trim(), remiseCumul: analyse.data.departDroit ? "ANNEE" as const : analyse.data.remiseCumul };
  const depart = erreurDepart(donnees.departDroit, codes);
  if (depart) return { ok: false, erreur: "validation", erreursChamps: { departDroit: depart } };
  const erreur = erreurFormule(donnees.formule, codes);
  if (erreur) return { ok: false, erreur: "validation", erreursChamps: { formule: erreur } };
  return { ok: true, donnees };
}
