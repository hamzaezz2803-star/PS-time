import { z } from "zod";
import { FUSEAU_HORAIRE } from "@/lib/constantes";
import { jourDansFuseau } from "@/lib/metier/dates";
import { TEXTES_REMPLACEMENTS } from "@/lib/textes/remplacements";
import { schemaJournees } from "./absence";
import { lireTexte, premieresErreurs } from "./commun";

const { erreurs } = TEXTES_REMPLACEMENTS;

export type DonneesRemplacement = { remplacantId: string; debut: string; fin: string };

const schemaRemplacement = z.object({ remplacantId: z.uuid({ error: erreurs.remplacant }) });

/** Remplaçant et période (366 jours au plus, pas encore terminée). */
export function validerRemplacement(formulaire: FormData): { ok: true; donnees: DonneesRemplacement } | { ok: false; erreursChamps: Record<string, string> } {
  const compte = schemaRemplacement.safeParse({ remplacantId: lireTexte(formulaire.get("remplacantId")) });
  const periode = schemaJournees.safeParse({ du: lireTexte(formulaire.get("du")), au: lireTexte(formulaire.get("au")) });
  if (!compte.success || !periode.success) {
    return { ok: false, erreursChamps: { ...(compte.success ? {} : premieresErreurs(compte.error)), ...(periode.success ? {} : premieresErreurs(periode.error)) } };
  }
  const { du, au } = periode.data;
  if (au < jourDansFuseau(new Date(), FUSEAU_HORAIRE)) return { ok: false, erreursChamps: { au: erreurs.passe } };
  return { ok: true, donnees: { remplacantId: compte.data.remplacantId, debut: du, fin: au } };
}
