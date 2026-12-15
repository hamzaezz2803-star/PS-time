/**
 * Calcul des compteurs d'un employé, jour par jour (demande du responsable du 03/12/2026) :
 * la formule donne la variation du jour (V) ; le cumul (C) est le cumul de la veille plus V,
 * remis à zéro chaque semaine, mois ou année, ou parti du droit aux congés d'un événement sur
 * la période de ce droit. Fonctions pures, testées dans compteurs.test.ts.
 */
import { calculerFormule, compilerFormule, type ErreurFormule, type ResultatCompilation } from "../formules/formule.ts";
import { ajouterJours, debutDuCumul, semaineDe, type RemiseCumul } from "./periodes.ts";
import { anciennete } from "./calendrier-jour.ts";
import { journeeLue } from "./journee-lue.ts";
import { variablesDuJour, variablesPour, type JourService, type ValeursVariables } from "./variables.ts";
import { AUCUN_CODE, type CodesCompteurs } from "./variables-evenements.ts";

/** Droit aux congés qui couvre un jour : début de sa période et ce qu'il donne (utilisable). */
export type DroitDuJour = { debut: string; acquis: number };

/**
 * Ce que le calcul doit connaître en plus des journées : les codes d'événements (variables
 * JOURS_, MIN_, PRIS_, SOLDE_), l'état des droits aux congés à une date (PRIS_ et SOLDE_) et le
 * droit d'un événement qui couvre une date (départ du cumul), et le premier jour du mois
 * comptable (remise à zéro des cumuls du mois et de l'année ; 1 par défaut).
 */
export type ContexteCalcul = {
  codes: CodesCompteurs;
  droitsAu?: (jour: string) => ValeursVariables;
  droitAu?: (code: string, jour: string) => DroitDuJour | null;
  premierJourMois?: number;
  /** Date d'embauche (AAAA-MM-JJ), pour l'ancienneté ; absente = ancienneté inconnue. */
  embauche?: string | null;
  /** Jours d'application : faux si le compteur ne s'applique pas à l'employé ce jour-là. */
  estApplique?: (idCompteur: string, jour: string) => boolean;
};
const SANS_CONTEXTE: ContexteCalcul = { codes: AUCUN_CODE };

/** Ce qu'il faut d'un compteur pour le calculer. */
export type DefinitionCompteur = { id: string; version: number; formule: string; remiseCumul: RemiseCumul; departDroit: string | null };

/** Valeur calculée, ou la raison de son absence (jamais remplacée par 0). */
export type Calcul = { ok: true; valeur: number } | { ok: false; erreur: ErreurFormule } | { ok: false; raison: "sans_droit" | "sans_donnee" | "non_applique" };

/** Variation (V) et cumul (C) d'un compteur pour un jour ; `debutCumul` : premier jour additionné. */
export type ValeurCompteur = { idCompteur: string; version: number; variation: Calcul; cumul: Calcul; debutCumul: string | null };

export type JourCalcule = { jour: string; valeurs: ValeurCompteur[] };

/**
 * Formules déjà compilées, par compteur et version : à garder d'un employé à l'autre (une
 * nouvelle version donne une nouvelle clé, l'ancienne n'est plus demandée).
 */
export type CacheFormules = Map<string, ResultatCompilation>;

const DECIMALES_CONSERVEES = 4;
const arrondir = (valeur: number) => Math.round(valeur * 10 ** DECIMALES_CONSERVEES) / 10 ** DECIMALES_CONSERVEES + 0;

function formuleCompilee(compteur: DefinitionCompteur, cache: CacheFormules, codes: CodesCompteurs): ResultatCompilation {
  // Les codes font partie de la clé : un événement créé ou supprimé change les variables connues.
  const cle = `${compteur.id}|${compteur.version}|${codes.evenements.join()}|${codes.droits.join()}`;
  let resultat = cache.get(cle);
  if (!resultat) {
    resultat = compilerFormule(compteur.formule, variablesPour(codes));
    cache.set(cle, resultat);
  }
  return resultat;
}

/**
 * Variables de chaque journée chargée (dans l'ordre, sans trou), avec TRAVAILLE_SEMAINE_AVANT_MIN
 * (temps travaillé connu du lundi à la veille ; inconnu si le lundi n'a pas été chargé) et
 * DEBIT_CREDIT_VEILLE_MIN (débit / crédit de la veille ; inconnu pour la première journée).
 */
export function variablesDesJours(jours: readonly JourService[], contexte: ContexteCalcul = SANS_CONTEXTE): ValeursVariables[] {
  const premier = jours[0]?.jour;
  let lundi = "";
  let travailleAvant = 0;
  let veille: ValeursVariables | null = null;
  return jours.map((journee) => {
    const valeurs: ValeursVariables = { ...variablesDuJour(journee, contexte.codes), ...contexte.droitsAu?.(journee.jour), ...anciennete(contexte.embauche ?? null, journee.jour) };
    const semaine = semaineDe(journee.jour).debut;
    if (semaine !== lundi) {
      lundi = semaine;
      travailleAvant = 0;
    }
    valeurs.TRAVAILLE_SEMAINE_AVANT_MIN = premier !== undefined && semaine >= premier ? travailleAvant : null;
    travailleAvant += valeurs.DUREE_TRAVAILLEE_MIN ?? 0;
    valeurs.DEBIT_CREDIT_VEILLE_MIN = veille?.DEBIT_CREDIT_MIN ?? null;
    veille = valeurs;
    return valeurs;
  });
}

/** Début du cumul d'un compteur pour un jour et ce qu'il vaut au départ ; null sans droit aux congés. */
function departDuCumul(compteur: DefinitionCompteur, jour: string, contexte: ContexteCalcul): { debut: string; valeur: number } | null {
  if (!compteur.departDroit) return { debut: debutDuCumul(jour, compteur.remiseCumul, contexte.premierJourMois), valeur: 0 };
  const droit = contexte.droitAu?.(compteur.departDroit, jour) ?? null;
  return droit ? { debut: droit.debut, valeur: droit.acquis } : null;
}

/** Cumul : départ + variations connues du début du cumul au jour (une variation inconnue n'est pas comptée). */
function cumulDuJour(variations: readonly Calcul[], jours: readonly JourService[], rang: number, depart: { debut: string; valeur: number }): Calcul {
  if (jours[0].jour > depart.debut) return { ok: false, raison: "sans_donnee" };
  let total = depart.valeur;
  let estConnu = depart.valeur !== 0;
  for (let indice = rang; indice >= 0 && jours[indice].jour >= depart.debut; indice -= 1) {
    const variation = variations[indice];
    if (variation.ok) {
      total += variation.valeur;
      estConnu = true;
    }
  }
  return estConnu ? { ok: true, valeur: arrondir(total) } : { ok: false, raison: "sans_donnee" };
}

/**
 * V et C de chaque compteur, pour chaque journée à partir de `depuis`. Les journées doivent se
 * suivre sans trou et commencer au plus tôt au début du plus ancien cumul demandé.
 */
export function calculerJours(
  compteurs: readonly DefinitionCompteur[],
  jours: readonly JourService[],
  depuis: string,
  cache: CacheFormules = new Map(),
  contexte: ContexteCalcul = SANS_CONTEXTE,
): JourCalcule[] {
  if (jours.length === 0) return [];
  const variables = variablesDesJours(jours, contexte);
  const compilations = compteurs.map((compteur) => formuleCompilee(compteur, cache, contexte.codes));
  const variationsParCompteur = compilations.map((compilation, numero) => {
    return variables.map((valeurs, rang): Calcul => {
      if (!compilation.ok) return { ok: false, erreur: compilation.erreur };
      if (contexte.estApplique && !contexte.estApplique(compteurs[numero].id, jours[rang].jour)) return { ok: false, raison: "non_applique" };
      const resultat = calculerFormule(compilation.formule, valeurs, compilation.formule.litJournee ? journeeLue(jours[rang]) : null);
      return resultat.ok ? { ok: true, valeur: arrondir(resultat.valeur) } : { ok: false, erreur: resultat.erreur };
    });
  });

  return jours.flatMap((journee, rang) => {
    if (journee.jour < depuis) return [];
    const valeurs = compteurs.map((compteur, numero): ValeurCompteur => {
      const variations = variationsParCompteur[numero];
      const variation = variations[rang];
      const base = { idCompteur: compteur.id, version: compteur.version, variation };
      // Une formule fausse ne donne aucun cumul : la même erreur s'affiche.
      const compilation = compilations[numero];
      if (!compilation.ok) return { ...base, cumul: { ok: false, erreur: compilation.erreur }, debutCumul: null };
      const depart = departDuCumul(compteur, journee.jour, contexte);
      if (!depart) return { ...base, cumul: { ok: false, raison: "sans_droit" }, debutCumul: null };
      return { ...base, cumul: cumulDuJour(variations, jours, rang, depart), debutCumul: depart.debut };
    });
    return [{ jour: journee.jour, valeurs }];
  });
}

/**
 * Premier jour à charger pour calculer les cumuls de `debut` à la fin : la veille du plus ancien
 * début de cumul (lundi, début du mois ou de l'année comptable) des jours affichés et de leur lundi (la veille
 * sert à DEBIT_CREDIT_VEILLE_MIN) ; pour un départ sur un droit aux congés, `joursDroit` jours avant.
 */
export function debutDuChargement(compteurs: readonly DefinitionCompteur[], debut: string, joursDroit: number, premierJourMois = 1): string {
  const candidats = [semaineDe(debut).debut];
  for (const compteur of compteurs) {
    candidats.push(compteur.departDroit ? ajouterJours(debut, -joursDroit) : debutDuCumul(debut, compteur.remiseCumul, premierJourMois));
  }
  return ajouterJours(candidats.reduce((plusTot, jour) => (jour < plusTot ? jour : plusTot)), -1);
}
