import { z } from "zod";
import { TEXTES_APPAREILS } from "../textes/appareils.ts";

const { erreurs } = TEXTES_APPAREILS.connues.fiche;

/**
 * Identifiants d'une badgeuse qui en exige (Hikvision). Mot de passe laissé vide : celui déjà
 * enregistré est gardé (il n'est jamais renvoyé au navigateur). Le mot de passe n'est ni nettoyé
 * ni raccourci : il doit arriver tel quel à l'appareil.
 */
export const schemaIdentifiantsAppareil = z.object({
  identifiantAppareil: z
    .string()
    .trim()
    .transform((valeur) => valeur || null)
    .pipe(z.string().regex(/^[A-Za-z0-9._-]{1,60}$/, { error: erreurs.identifiantAppareil }).nullable()),
  motDePasseAppareil: z
    .string()
    .transform((valeur) => (valeur === "" ? undefined : valeur))
    .pipe(z.string().max(64, { error: erreurs.motDePasseAppareil }).optional()),
});
