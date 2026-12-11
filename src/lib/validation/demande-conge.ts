import { z } from "zod";
import { DECISIONS_VALIDATION, LONGUEUR_MAX_MOTIF_REFUS } from "@/lib/constantes";
import { TEXTES_DEMANDES } from "@/lib/textes/demandes-conges";
import { schemaEvenement, schemaJournees } from "./absence";
import { lireTexte, premieresErreurs, texteFacultatif } from "./commun";

const { erreurs } = TEXTES_DEMANDES;

export type DonneesDemande = { employeId: string; evenementId: string; remarque: string | null; debut: string; fin: string };

const schemaDemande = schemaEvenement.extend({ employeId: z.uuid({ error: erreurs.employeVide }) }).and(schemaJournees);

/** Demande envoyée par le formulaire : un employé, un événement, des journées entières du ... au ... */
export function validerDemande(formulaire: FormData): { ok: true; donnees: DonneesDemande } | { ok: false; erreursChamps: Record<string, string> } {
  const analyse = schemaDemande.safeParse({
    employeId: lireTexte(formulaire.get("employeId")),
    evenementId: lireTexte(formulaire.get("evenementId")),
    remarque: lireTexte(formulaire.get("remarque")),
    du: lireTexte(formulaire.get("du")),
    au: lireTexte(formulaire.get("au")),
  });
  if (!analyse.success) return { ok: false, erreursChamps: premieresErreurs(analyse.error) };
  const { employeId, evenementId, remarque, du, au } = analyse.data;
  return { ok: true, donnees: { employeId, evenementId, remarque, debut: du, fin: au } };
}

const schemaDecision = z
  .object({
    id: z.uuid(),
    decision: z.enum(DECISIONS_VALIDATION),
    motif: texteFacultatif.pipe(z.string().max(LONGUEUR_MAX_MOTIF_REFUS, { error: erreurs.motifTropLong(LONGUEUR_MAX_MOTIF_REFUS) }).nullable()),
  })
  .refine((saisie) => saisie.decision !== "refusee" || saisie.motif !== null, { path: ["motif"], error: erreurs.motifVide });

export type DonneesDecision = z.infer<typeof schemaDecision>;

/** Décision d'un validateur : accorder, ou refuser avec un motif. */
export function validerDecision(entree: unknown): { ok: true; donnees: DonneesDecision } | { ok: false; erreur: string } {
  const analyse = schemaDecision.safeParse(entree);
  if (analyse.success) return { ok: true, donnees: analyse.data };
  return { ok: false, erreur: premieresErreurs(analyse.error).motif ?? erreurs.donnees };
}
