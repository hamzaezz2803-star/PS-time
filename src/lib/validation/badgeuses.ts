import { z } from "zod";
import { LONGUEUR_MAX_CODE_BADGEUSE, LONGUEUR_MAX_LIBELLE_BADGEUSE } from "@/lib/constantes";
import { estAdressePrivee } from "@/lib/metier/badgeuses/reseau";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { Resultat } from "@/types";
import { lireChamps, premieresErreurs, texteFacultatif } from "./commun";

const { erreurs } = TEXTES_APPAREILS.connues.fiche;

/** Adresse d'une badgeuse : IPv4 d'un réseau privé seulement (jamais une adresse d'Internet). */
export const schemaAdresseBadgeuse = z
  .string()
  .trim()
  .max(15)
  .refine(estAdressePrivee);

const schemaFiche = z.object({
  code: texteFacultatif
    .transform((code) => code?.toUpperCase() ?? null)
    .pipe(z.string().regex(new RegExp(`^[A-Z0-9][A-Z0-9_-]{0,${LONGUEUR_MAX_CODE_BADGEUSE - 1}}$`), { error: erreurs.code }).nullable()),
  libelle: texteFacultatif.pipe(z.string().max(LONGUEUR_MAX_LIBELLE_BADGEUSE, { error: erreurs.libelle }).nullable()),
  departementId: z.union([z.literal("").transform(() => null), z.uuid()], { error: erreurs.zone }),
  adresse: z.string().trim().refine(estAdressePrivee, { error: TEXTES_APPAREILS.connues.adresse.refus.invalide }),
});
export type FicheBadgeuse = z.output<typeof schemaFiche>;

/** Fiche d'une badgeuse : code, libellé et zone facultatifs, adresse IP. */
export function validerFicheBadgeuse(formulaire: FormData): Resultat<FicheBadgeuse> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaFiche.safeParse(lireChamps(formulaire, ["code", "libelle", "departementId", "adresse"]));
  return analyse.success ? { ok: true, donnees: analyse.data } : { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}
