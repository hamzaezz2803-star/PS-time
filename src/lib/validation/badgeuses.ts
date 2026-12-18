import { z } from "zod";
import { LONGUEUR_MAX_CODE_BADGEUSE, LONGUEUR_MAX_LIBELLE_BADGEUSE } from "@/lib/constantes";
import { estAdressePrivee } from "@/lib/metier/badgeuses/reseau";
import { TEXTES_APPAREILS } from "@/lib/textes/appareils";
import type { Resultat } from "@/types";
import { lireChamps, premieresErreurs, texteFacultatif } from "./commun";
import { schemaIdentifiantsAppareil } from "./identifiants-badgeuse";

const { erreurs } = TEXTES_APPAREILS.connues.fiche;

/** Adresse d'une badgeuse : IPv4 d'un réseau privé seulement (jamais une adresse d'Internet). */
export const schemaAdresseBadgeuse = z
  .string()
  .trim()
  .max(15)
  .refine(estAdressePrivee);

const schemaFiche = schemaIdentifiantsAppareil.extend({
  code: texteFacultatif
    .transform((code) => code?.toUpperCase() ?? null)
    .pipe(z.string().regex(new RegExp(`^[A-Z0-9][A-Z0-9_-]{0,${LONGUEUR_MAX_CODE_BADGEUSE - 1}}$`), { error: erreurs.code }).nullable()),
  libelle: texteFacultatif.pipe(z.string().max(LONGUEUR_MAX_LIBELLE_BADGEUSE, { error: erreurs.libelle }).nullable()),
  departementId: z.union([z.literal("").transform(() => null), z.uuid()], { error: erreurs.zone }),
  adresse: z.string().trim().refine(estAdressePrivee, { error: TEXTES_APPAREILS.connues.adresse.refus.invalide }),
});
export type FicheSaisie = z.output<typeof schemaFiche>;
/** Fiche telle qu'enregistrée : le mot de passe n'y est plus que chiffré (undefined : inchangé). */
export type FicheBadgeuse = Omit<FicheSaisie, "motDePasseAppareil"> & { motDePasseChiffre: string | undefined };

/** Fiche d'une badgeuse : code, libellé et zone facultatifs, adresse IP, identifiants de l'appareil. */
export function validerFicheBadgeuse(formulaire: FormData): Resultat<FicheSaisie> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaFiche.safeParse(lireChamps(formulaire, ["code", "libelle", "departementId", "adresse", "identifiantAppareil", "motDePasseAppareil"]));
  return analyse.success ? { ok: true, donnees: analyse.data } : { ok: false, erreur: "validation", erreursChamps: premieresErreurs(analyse.error) };
}
