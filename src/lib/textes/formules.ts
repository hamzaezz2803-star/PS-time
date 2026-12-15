/** Messages lisibles des erreurs de formule (compteurs). */
import { FORMULE_DECIMALES_MAX, FORMULE_LONGUEUR_MAX, FORMULE_NOEUDS_MAX, FORMULE_PROFONDEUR_MAX } from "../constantes.ts";
import type { CodeErreurFormule, ErreurFormule } from "../metier/formules/formule.ts";

const ATTENDUS: Record<string, string> = {
  "(": "une parenthèse ouvrante « ( »",
  ")": "une parenthèse fermante « ) »",
  valeur: "un nombre, une variable ou une fonction",
  fin: "la suite de la formule (elle s'arrête trop tôt)",
  fin_attendue: "la fin de la formule (un élément est en trop)",
  comparaison_enchainee: "une seule comparaison à la fois (utilisez ET : A > 1 ET A < 5)",
  nombre: "un nombre",
  ALORS: "le mot ALORS après la condition",
  FINSI: "le mot FINSI (un SI n'est pas fermé)",
  affectation: "le signe = après le nom de la variable",
  instruction: "une instruction : J = ..., T01 = ..., SI ... ALORS ou STOP",
  resultat: "au moins une ligne « J = ... » (J est le résultat du jour)",
  plage: "un type de plage : FIXE, VARIABLE, EXTREMITE, REPAS, RETARD_TOLERE, NEUTRALISEE ou INTERDITE",
  "}": "la fin du commentaire « } »",
  booleen: "une condition (vrai ou faux), par exemple RETARD_MIN > 5",
};

const MESSAGES: Record<CodeErreurFormule, (detail: string) => string> = {
  FORMULE_VIDE: () => "Saisissez l'algorithme.",
  FORMULE_TROP_LONGUE: () => `La formule est trop longue (${FORMULE_LONGUEUR_MAX} caractères au maximum).`,
  FORMULE_TROP_PROFONDE: () => `La formule a trop de niveaux imbriqués (${FORMULE_PROFONDEUR_MAX} au maximum).`,
  FORMULE_TROP_COMPLEXE: () => `La formule est trop complexe (${FORMULE_NOEUDS_MAX} éléments au maximum).`,
  CARACTERE_INVALIDE: (detail) => `Le caractère « ${detail} » n'est pas permis.`,
  NOMBRE_INVALIDE: (detail) => `« ${detail} » n'est pas un nombre valide (le séparateur décimal est le point : 1.5).`,
  SYNTAXE: (detail) => `Formule incomplète ou mal écrite : on attendait ${ATTENDUS[detail] ?? detail}.`,
  VARIABLE_INCONNUE: (detail) => `La variable « ${detail} » n'existe pas.`,
  FONCTION_INCONNUE: (detail) => `La fonction « ${detail} » n'existe pas.`,
  NOMBRE_ARGUMENTS: (detail) => `La fonction ${detail} n'a pas le bon nombre de valeurs entre parenthèses.`,
  TYPE_INCORRECT: (detail) => `Ici, on attendait ${ATTENDUS[detail] ?? detail}.`,
  RESULTAT_NON_NUMERIQUE: () => "Le résultat doit être un nombre, pas une condition. Utilisez IF(condition, 1, 0).",
  DONNEE_MANQUANTE: () => "Donnée manquante : le calcul est impossible.",
  DIVISION_PAR_ZERO: () => "Division par zéro : le calcul est impossible.",
  ARGUMENT_INVALIDE: () => `ROUND attend un nombre entier de décimales, de 0 à ${FORMULE_DECIMALES_MAX}.`,
  VALEUR_INVALIDE: () => "Le résultat est trop grand pour être calculé.",
};

function emplacement(position: number, texte: string): string {
  const avant = texte.slice(0, position).split("\n");
  return texte.includes("\n") ? `(ligne ${avant.length}, caractère ${avant[avant.length - 1].length + 1})` : `(caractère ${position + 1})`;
}

/** Message complet : explication, variables manquantes, et position (comptée à partir de 1 ; la ligne aussi si `texte` en a plusieurs). */
export function messageErreurFormule(erreur: ErreurFormule, texte = ""): string {
  const parties = [MESSAGES[erreur.code](erreur.detail ?? "")];
  if (erreur.variables && erreur.variables.length > 0) parties.push(`Sans valeur : ${erreur.variables.join(", ")}.`);
  if (erreur.position !== undefined) parties.push(emplacement(erreur.position, texte));
  return parties.join(" ");
}

/** Aide de l'éditeur : fonctions (texte inséré, syntaxe, explication). */
export const AIDE_FONCTIONS = [
  { nom: "IF", insertion: "IF(, , )", syntaxe: "IF(condition, si vrai, si faux)", description: "Choisit une valeur selon une condition." },
  { nom: "MIN", insertion: "MIN(, )", syntaxe: "MIN(a, b, ...)", description: "La plus petite valeur." },
  { nom: "MAX", insertion: "MAX(, )", syntaxe: "MAX(a, b, ...)", description: "La plus grande valeur." },
  { nom: "ABS", insertion: "ABS()", syntaxe: "ABS(x)", description: "Valeur sans signe." },
  { nom: "ROUND", insertion: "ROUND(, 0)", syntaxe: "ROUND(x, décimales)", description: "Arrondi (0 à 10 décimales)." },
  { nom: "FLOOR", insertion: "FLOOR()", syntaxe: "FLOOR(x)", description: "Arrondi vers le bas." },
  { nom: "CEIL", insertion: "CEIL()", syntaxe: "CEIL(x)", description: "Arrondi vers le haut." },
  { nom: "COALESCE", insertion: "COALESCE(, 0)", syntaxe: "COALESCE(a, b, ...)", description: "Première valeur connue : remplace une donnée manquante." },
  { nom: "PRES", insertion: "PRES(21:00, 30:00)", syntaxe: "PRES(de, à)", description: "Minutes de présence entre deux heures (30:00 = 06:00 le lendemain)." },
  { nom: "PRES dans une plage", insertion: "PRES(00:00, 24:00, VARIABLE)", syntaxe: "PRES(de, à, plage)", description: "Présence dans un type de plage : FIXE, VARIABLE, EXTREMITE, REPAS, RETARD_TOLERE, NEUTRALISEE, INTERDITE." },
  { nom: "ABSENCE", insertion: "ABSENCE(00:00, 24:00, FIXE)", syntaxe: "ABSENCE(de, à, plage)", description: "Minutes de la plage sans présence (plages fixes si elle n'est pas dite). Inconnue tant que la journée n'est pas finie." },
  { nom: "DIV", insertion: "DIV(, 15)", syntaxe: "DIV(a, b)", description: "Division entière : nombre de tranches complètes." },
  { nom: "MOD", insertion: "MOD(, 2)", syntaxe: "MOD(a, b)", description: "Reste de la division entière." },
] as const;

/** Aide de l'éditeur : instructions d'un algorithme. */
export const AIDE_INSTRUCTIONS = [
  { nom: "J", insertion: "J = ", syntaxe: "J = ...", description: "Résultat du jour." },
  { nom: "T01", insertion: "T01 = ", syntaxe: "T01 = ...", description: "Variable de travail, de T01 à T99 (0 au départ)." },
  { nom: "SI", insertion: "SI  ALORS\n  J = 0\nFINSI\n", syntaxe: "SI ... ALORS ... FINSI", description: "Fait la suite seulement si la condition est vraie." },
  { nom: "SINON", insertion: "SI  ALORS\n  J = 0\nSINON\n  J = 0\nFINSI\n", syntaxe: "SI ... SINON ... FINSI", description: "Une suite si c'est vrai, une autre sinon." },
  { nom: "STOP", insertion: "STOP\n", syntaxe: "STOP", description: "Arrête le calcul, J garde sa valeur." },
  { nom: "commentaire", insertion: "{  }\n", syntaxe: "{ commentaire }", description: "Texte ignoré par le calcul." },
  { nom: "heure", insertion: "08:00", syntaxe: "08:00", description: "Heure ou durée, comptée en minutes (480)." },
] as const;

/** Algorithmes prêts à adapter. */
export const MODELES_ALGORITHME = [
  { nom: "Retard au-delà d'une tolérance", texte: "{ Retard compté au-delà de 10 minutes }\nSI RETARD_MIN > 00:10 ALORS\n  J = RETARD_MIN - 00:10\nSINON\n  J = 0\nFINSI" },
  { nom: "Heures de nuit", texte: "{ Présence entre 21:00 et 06:00 le lendemain }\nJ = PRES(21:00, 30:00)" },
  { nom: "Heures du dimanche", texte: "{ Présence du dimanche }\nSI JOUR_SEMAINE = 7 ALORS\n  J = DUREE_TRAVAILLEE_MIN\nFINSI" },
  { nom: "Travail un jour férié ou de repos", texte: "{ Temps travaillé un jour de repos ou férié }\nSI JOUR_REPOS = 1 ET PRESENT = 1 ALORS\n  J = DUREE_TRAVAILLEE_MIN\nFINSI" },
  {
    nom: "Heures sup. de la semaine",
    texte: "{ Heures au-delà de 44:00 dans la semaine }\nT01 = TRAVAILLE_SEMAINE_AVANT_MIN\nT02 = T01 + COALESCE(DUREE_VALIDEE_MIN, 0)\nJ = MAX(T02 - 44:00, 0) - MAX(T01 - 44:00, 0)",
  },
  { nom: "Dépassement par tranche", texte: "{ Dépassement compté par quart d'heure complet }\nJ = DIV(DEPASSEMENT_MIN, 15) * 15" },
  { nom: "Absence pendant l'horaire", texte: "{ Temps non pointé pendant les plages fixes }\nJ = ABSENCE(00:00, 48:00, FIXE)" },
  { nom: "Pause trop longue", texte: "{ Pause au-delà d'une heure }\nJ = MAX(DUREE_PAUSE_MIN - 01:00, 0)" },
  { nom: "Prime de panier", texte: "{ 1 panier par jour de 6 heures et plus }\nSI DUREE_VALIDEE_MIN >= 06:00 ALORS\n  J = 1\nFINSI" },
] as const;

/** Aide de l'éditeur : opérateurs et mots-clés. */
export const AIDE_OPERATEURS = [
  { symbole: "+", description: "addition" },
  { symbole: "-", description: "soustraction" },
  { symbole: "*", description: "multiplication" },
  { symbole: "/", description: "division" },
  { symbole: ">", description: "plus grand" },
  { symbole: ">=", description: "plus grand ou égal" },
  { symbole: "<", description: "plus petit" },
  { symbole: "<=", description: "plus petit ou égal" },
  { symbole: "=", description: "égal" },
  { symbole: "!=", description: "différent" },
  { symbole: "ET", description: "et" },
  { symbole: "OU", description: "ou" },
  { symbole: "NON", description: "non" },
] as const;
