/**
 * Demandes de congé validées à trois niveaux (11/12/2026, demande du responsable) : règles pures,
 * testées dans demandes-conges.test.ts.
 */
import { NIVEAUX_VALIDATION, type DECISIONS_VALIDATION, type STATUTS_DEMANDE } from "../constantes.ts";
import { peutAcceder, type Droits, type Page } from "./droits.ts";

export type NiveauValidation = (typeof NIVEAUX_VALIDATION)[number];
export type StatutDemande = (typeof STATUTS_DEMANDE)[number];
export type DecisionValidation = (typeof DECISIONS_VALIDATION)[number];

/** Page qui donne le droit de se prononcer à chaque niveau. */
export const PAGE_DU_NIVEAU = { 1: "validation_niveau_1", 2: "validation_niveau_2", 3: "validation_niveau_3" } as const satisfies Record<NiveauValidation, Page>;

export const DERNIER_NIVEAU: NiveauValidation = 3;

export const estNiveauValidation = (valeur: number): valeur is NiveauValidation => (NIVEAUX_VALIDATION as readonly number[]).includes(valeur);

/** Niveaux où ce compte peut se prononcer (tous pour un super administrateur). */
export const niveauxValidables = (droits: Droits): NiveauValidation[] => NIVEAUX_VALIDATION.filter((niveau) => peutAcceder(droits, PAGE_DU_NIVEAU[niveau]));

/** Vrai si le compte peut ouvrir la page de validation (au moins un niveau). */
export const peutValiderDesDemandes = (droits: Droits): boolean => niveauxValidables(droits).length > 0;

export type EtatDemande = { statut: StatutDemande; niveau: number };

export type Suite =
  | { ok: true; statut: StatutDemande; niveau: NiveauValidation; estFinale: boolean }
  | { ok: false; erreur: "deja_traitee" | "niveau_interdit" };

/**
 * Ce que devient une demande après la décision d'un validateur au niveau qu'elle attend :
 * accordée, elle passe au niveau suivant, ou devient validée au dernier (`estFinale` : la saisie
 * d'événement est alors créée) ; refusée, elle s'arrête à ce niveau.
 */
export function suiteDeLaDecision(demande: EtatDemande, decision: DecisionValidation, droits: Droits): Suite {
  if (demande.statut !== "en_attente" || !estNiveauValidation(demande.niveau)) return { ok: false, erreur: "deja_traitee" };
  const niveau = demande.niveau;
  if (!niveauxValidables(droits).includes(niveau)) return { ok: false, erreur: "niveau_interdit" };
  if (decision === "refusee") return { ok: true, statut: "refusee", niveau, estFinale: false };
  if (niveau === DERNIER_NIVEAU) return { ok: true, statut: "validee", niveau, estFinale: true };
  return { ok: true, statut: "en_attente", niveau: (niveau + 1) as NiveauValidation, estFinale: false };
}
