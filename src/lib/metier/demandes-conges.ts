/**
 * Signature des demandes de congé, étape par étape, d'après le circuit recopié dans la demande à sa
 * création (13/12/2026, demande du responsable). Règles pures, testées dans demandes-conges.test.ts.
 */
import type { DECISIONS_VALIDATION, STATUTS_DEMANDE } from "../constantes.ts";
import { resoudreEtape, type EtapeCircuit, type EtapeResolue, type TypeSignataire } from "./circuits.ts";
import type { Signataires } from "./hierarchie.ts";

export type StatutDemande = (typeof STATUTS_DEMANDE)[number];
export type DecisionValidation = (typeof DECISIONS_VALIDATION)[number];

/** Responsables actuels de l'employé et comptes actifs : relus à chaque fois, jamais figés dans la demande. */
export type Contexte = { signataires: Signataires; comptesActifs: ReadonlySet<string> };

/** Compte qui se prononce, avec ceux qu'il remplace aujourd'hui. */
export type Validateur = { id: string; estSuperAdmin: boolean; remplaces: readonly { id: string; nom: string; estSuperAdmin: boolean }[] };

/**
 * Ce compte peut-il signer l'étape en cours ? En son nom (`pour` : null), ou pour la personne qu'il
 * remplace (son nom). Un super administrateur peut signer toute étape. Sans titulaire actif, l'étape
 * en cours revient aux super administrateurs, même facultative : une demande n'est jamais bloquée.
 */
export function droitDeSigner(etape: EtapeResolue, validateur: Validateur): { pour: string | null } | null {
  const estTitulaire = (compte: { id: string; estSuperAdmin: boolean }) => (etape.par === "compte" ? compte.id === etape.compteId : compte.estSuperAdmin);
  if (estTitulaire(validateur)) return { pour: null };
  const remplace = validateur.remplaces.find(estTitulaire);
  if (remplace) return { pour: remplace.nom };
  return validateur.estSuperAdmin ? { pour: null } : null;
}

/**
 * Comptes à prévenir qu'une étape les attend : le titulaire, ou les super administrateurs, et ceux
 * qui les remplacent aujourd'hui. Mêmes règles que `droitDeSigner`.
 */
export function comptesAPrevenir(etape: EtapeResolue, superAdmins: readonly string[], remplacements: readonly { titulaireId: string; remplacantId: string }[]): string[] {
  const titulaires = etape.par === "compte" ? [etape.compteId] : superAdmins;
  return [...new Set([...titulaires, ...remplacements.filter(({ titulaireId }) => titulaires.includes(titulaireId)).map(({ remplacantId }) => remplacantId)])];
}

/** Première étape à signer après ce rang (1 = première étape), sans les facultatives sans titulaire ; null s'il n'y en a plus. */
function prochaineEtape(etapes: readonly EtapeCircuit[], apres: number, { signataires, comptesActifs }: Contexte): number | null {
  const rang = etapes.findIndex((etape, position) => position >= apres && resoudreEtape(etape, signataires, comptesActifs).par !== "passee");
  return rang === -1 ? null : rang + 1;
}

/** Étape attendue par une nouvelle demande. Si toutes seraient passées, la dernière reste : un super administrateur la signe. */
export const premiereEtape = (etapes: readonly EtapeCircuit[], contexte: Contexte): number => prochaineEtape(etapes, 0, contexte) ?? etapes.length;

type EtatDemande = { statut: StatutDemande; niveau: number };

export type Suite =
  | { ok: true; statut: StatutDemande; niveau: number; estFinale: boolean; pour: string | null }
  | { ok: false; erreur: "deja_traitee" | "etape_interdite" };

/**
 * Ce que devient une demande après une décision à l'étape qu'elle attend : accordée, elle passe à
 * l'étape suivante, ou devient validée (`estFinale` : la saisie d'événement est alors créée) ;
 * refusée, elle s'arrête.
 */
export function suiteDeLaDecision(demande: EtatDemande, etapes: readonly EtapeCircuit[], decision: DecisionValidation, contexte: Contexte, validateur: Validateur): Suite {
  const etape = etapes[demande.niveau - 1];
  if (demande.statut !== "en_attente" || !etape) return { ok: false, erreur: "deja_traitee" };
  const droit = droitDeSigner(resoudreEtape(etape, contexte.signataires, contexte.comptesActifs), validateur);
  if (!droit) return { ok: false, erreur: "etape_interdite" };
  if (decision === "refusee") return { ok: true, statut: "refusee", niveau: demande.niveau, estFinale: false, ...droit };
  const suivante = prochaineEtape(etapes, demande.niveau, contexte);
  if (suivante === null) return { ok: true, statut: "validee", niveau: demande.niveau, estFinale: true, ...droit };
  return { ok: true, statut: "en_attente", niveau: suivante, estFinale: false, ...droit };
}

export type DecisionPrise = { niveau: number; estAccord: boolean; nom: string; pour: string | null; motif: string | null };

/** Une ligne du suivi. `compteId` : qui doit signer (null : un super administrateur), pour une étape en cours ou à venir. */
export type EtapeSuivie = { ordre: number; signataire: TypeSignataire } & (
  | { etat: "accordee" | "refusee"; decision: DecisionPrise }
  | { etat: "passee" }
  | { etat: "en_cours" | "a_venir"; compteId: string | null }
);

/** Suivi d'une demande : décisions prises, étape en cours, étapes à venir (aucune après un refus). */
export function suivreEtapes({ statut, niveau }: EtatDemande, etapes: readonly EtapeCircuit[], decisions: readonly DecisionPrise[], contexte: Contexte): EtapeSuivie[] {
  return etapes.flatMap((etape, position): EtapeSuivie[] => {
    const commun = { ordre: position + 1, signataire: etape.signataire };
    const decision = decisions.find((prise) => prise.niveau === commun.ordre);
    if (decision) return [{ ...commun, etat: decision.estAccord ? "accordee" : "refusee", decision }];
    if (commun.ordre < niveau || statut === "validee") return [{ ...commun, etat: "passee" }];
    if (statut === "refusee") return [];
    const resolue = resoudreEtape(etape, contexte.signataires, contexte.comptesActifs);
    const compteId = resolue.par === "compte" ? resolue.compteId : null;
    if (commun.ordre === niveau) return [{ ...commun, etat: "en_cours", compteId }];
    return [resolue.par === "passee" ? { ...commun, etat: "passee" } : { ...commun, etat: "a_venir", compteId }];
  });
}
