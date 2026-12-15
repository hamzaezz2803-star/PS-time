/**
 * Moteur des formules de compteurs : un petit langage sûr, interprété par nos soins
 * (découpage → arbre → contrôle de types → calcul). Jamais d'`eval`, de `new Function`
 * ni de SQL construit depuis la formule. Fonctions pures, testées dans formule.test.ts.
 *
 * Exemple : IF(RETARD_MIN > 5, RETARD_MIN, 0), ou un algorithme de plusieurs instructions
 * (algorithme.ts).
 */
import { FORMULE_LONGUEUR_MAX } from "../../constantes.ts";
import { analyserAlgorithme, estAlgorithme, executerAlgorithme, expressionsDe, verifierAlgorithme, type Etape, type Instruction } from "./algorithme.ts";
import { calculer } from "./evaluation.ts";
import { EchecFormule, type ErreurFormule } from "./erreurs.ts";
import { decouper } from "./lexer.ts";
import { analyser, type Noeud } from "./parser.ts";
import { FONCTIONS_DE_PLAGE, type JourneeLue } from "./plages.ts";
import { typer } from "./typage.ts";

export type { Etape } from "./algorithme.ts";
export type { CodeErreurFormule, ErreurFormule } from "./erreurs.ts";

/** Formule vérifiée, prête à être calculée autant de fois qu'il faut (réutilisable entre employés). */
export type FormuleCompilee = {
  calcul: { type: "formule"; arbre: Noeud } | { type: "algorithme"; instructions: Instruction[] };
  /** Variables utilisées, en majuscules, sans doublon et triées. */
  variables: string[];
  /** PRES ou ABSENCE lisent les présences de la journée ; `litPlages` : aussi les plages du profil. */
  litJournee: boolean;
  litPlages: boolean;
};

export type ResultatCompilation = { ok: true; formule: FormuleCompilee } | { ok: false; erreur: ErreurFormule };
export type ResultatCalcul = { ok: true; valeur: number } | { ok: false; erreur: ErreurFormule };

/** Exécute `action` en transformant une erreur de formule en résultat explicite. */
function sansException<T>(action: () => T): T | { ok: false; erreur: ErreurFormule } {
  try {
    return action();
  } catch (erreur) {
    if (erreur instanceof EchecFormule) return { ok: false, erreur: erreur.erreur };
    throw erreur;
  }
}

/** PRES avec un type de plage, ou ABSENCE (plages fixes par défaut). */
function litDesPlages(noeud: Noeud): boolean {
  if (noeud.type === "unaire") return litDesPlages(noeud.operande);
  if (noeud.type === "binaire") return litDesPlages(noeud.gauche) || litDesPlages(noeud.droite);
  return noeud.type === "fonction" && (noeud.nom === "ABSENCE" || (noeud.nom === "PRES" && noeud.arguments.length > 2) || noeud.arguments.some(litDesPlages));
}

/** Noms des variables et des fonctions utilisées. */
function nomsUtilises(noeud: Noeud): string[] {
  switch (noeud.type) {
    case "variable":
      return [noeud.nom];
    case "unaire":
      return nomsUtilises(noeud.operande);
    case "binaire":
      return [...nomsUtilises(noeud.gauche), ...nomsUtilises(noeud.droite)];
    case "fonction":
      return [noeud.nom, ...noeud.arguments.flatMap(nomsUtilises)];
    default:
      return [];
  }
}

function compilee(calcul: FormuleCompilee["calcul"], connues: ReadonlySet<string>): ResultatCompilation {
  const noeuds = calcul.type === "formule" ? [calcul.arbre] : expressionsDe(calcul.instructions).map(({ noeud }) => noeud);
  const noms = new Set(noeuds.flatMap(nomsUtilises));
  const variables = [...noms].filter((nom) => connues.has(nom)).sort();
  return { ok: true, formule: { calcul, variables, litJournee: [...FONCTIONS_DE_PLAGE].some((nom) => noms.has(nom)), litPlages: noeuds.some(litDesPlages) } };
}

/**
 * Vérifie une formule. `variablesConnues` : noms des variables disponibles pour la périodicité
 * visée (une variable connue ailleurs mais pas ici est une erreur). Le résultat doit être un nombre.
 */
export function compilerFormule(formule: string, variablesConnues: Iterable<string>): ResultatCompilation {
  if (formule.trim() === "") return { ok: false, erreur: { code: "FORMULE_VIDE" } };
  if (formule.length > FORMULE_LONGUEUR_MAX) return { ok: false, erreur: { code: "FORMULE_TROP_LONGUE" } };
  const connues = new Set([...variablesConnues].map((nom) => nom.toUpperCase()));

  return sansException((): ResultatCompilation => {
    const jetons = decouper(formule);
    // Seulement des commentaires.
    if (jetons.length === 1) return { ok: false, erreur: { code: "FORMULE_VIDE" } };
    if (estAlgorithme(jetons)) {
      const instructions = analyserAlgorithme(jetons);
      verifierAlgorithme(instructions, connues);
      return compilee({ type: "algorithme", instructions }, connues);
    }
    const arbre = analyser(jetons);
    if (typer(arbre, connues) !== "nombre") return { ok: false, erreur: { code: "RESULTAT_NON_NUMERIQUE", position: arbre.position } };
    return compilee({ type: "formule", arbre }, connues);
  });
}

/**
 * Calcule une formule compilée avec les valeurs données (clé : nom de variable, en majuscules ou
 * non ; null ou absente = donnée manquante) et la journée lue par PRES et ABSENCE. On ne renvoie jamais 0 à la place d'une erreur. `etapes` reçoit,
 * si elle est donnée, chaque instruction exécutée (essai pas à pas).
 */
export function calculerFormule(formule: FormuleCompilee, valeurs: Readonly<Record<string, number | null>>, journee: JourneeLue | null = null, etapes?: Etape[]): ResultatCalcul {
  const enMajuscules = new Map(Object.entries(valeurs).map(([nom, valeur]) => [nom.toUpperCase(), valeur]));
  const contexte = { valeurs: enMajuscules, manquantes: new Set<string>(), journee };

  return sansException((): ResultatCalcul => {
    const { calcul } = formule;
    const valeur = calcul.type === "formule" ? calculer(calcul.arbre, contexte) : executerAlgorithme(calcul.instructions, contexte, etapes);
    if (valeur === null) return { ok: false, erreur: { code: "DONNEE_MANQUANTE", variables: [...contexte.manquantes].sort() } };
    // Le typage garantit un nombre ; -0 est ramené à 0 pour l'affichage.
    return { ok: true, valeur: (valeur as number) + 0 };
  });
}
