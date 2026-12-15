import { z } from "zod";
import { ETAPES_CIRCUIT_MAX, SIGNATAIRES_ETAPE } from "@/lib/constantes";
import { aUnSignataireEnDouble } from "@/lib/metier/circuits";
import { TEXTES_CIRCUITS } from "@/lib/textes/circuits";
import type { Resultat } from "@/types";
import { lireTexte, premieresErreurs } from "./commun";

const { erreurs } = TEXTES_CIRCUITS;

/** Liste déroulante facultative : vide = toutes. */
const choixFacultatif = (erreur: string) => z.string().transform((valeur) => valeur || null).pipe(z.uuid({ error: erreur }).nullable());

const schemaEtape = z
  .object({ signataire: z.enum(SIGNATAIRES_ETAPE), compteId: z.uuid().nullable(), estObligatoire: z.boolean() })
  .refine(({ signataire, compteId }) => (signataire === "compte") === (compteId !== null));

const schemaCircuit = z.object({
  departementId: choixFacultatif(erreurs.cible),
  evenementId: choixFacultatif(erreurs.cible),
  etapes: z
    .array(schemaEtape, { error: erreurs.etapes })
    .min(1, { error: erreurs.sansEtape })
    .max(ETAPES_CIRCUIT_MAX, { error: erreurs.tropEtapes })
    .refine((etapes) => !aUnSignataireEnDouble(etapes), { error: erreurs.double }),
});

export type DonneesCircuit = z.infer<typeof schemaCircuit>;

/** Étapes envoyées en JSON dans un champ caché ; un texte illisible sera refusé par le schéma. */
function lireEtapes(valeur: unknown): unknown {
  try {
    return JSON.parse(lireTexte(valeur));
  } catch {
    return null;
  }
}

/** Valide le formulaire d'un circuit : portée (unité, demande) et étapes. */
export function validerCircuit(formulaire: FormData): Resultat<DonneesCircuit> & { erreursChamps?: Record<string, string> } {
  const analyse = schemaCircuit.safeParse({
    departementId: lireTexte(formulaire.get("departementId")),
    evenementId: lireTexte(formulaire.get("evenementId")),
    etapes: lireEtapes(formulaire.get("etapes")),
  });
  if (analyse.success) return { ok: true, donnees: analyse.data };
  // Une étape mal formée (jamais produite par l'écran) donne le message général des étapes.
  const champs = premieresErreurs(analyse.error);
  const etapeIllisible = analyse.error.issues.some(({ path }) => path[0] === "etapes" && path.length > 1);
  return { ok: false, erreur: "validation", erreursChamps: etapeIllisible ? { ...champs, etapes: erreurs.etapes } : champs };
}
