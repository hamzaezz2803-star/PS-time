/**
 * Algorithme d'un compteur, d'après les règles de calcul de Gestor (13/12/2026, demande du
 * responsable) : une suite d'instructions au lieu d'une seule formule.
 *
 *   { Retard au-delà de 10 minutes }
 *   SI RETARD_MIN > 10 ALORS
 *     T01 = RETARD_MIN - 10
 *     J = T01
 *   SINON
 *     J = 0
 *   FINSI
 *
 * J est le résultat du jour, T01 à T99 des variables de travail (0 au départ). Interprété
 * instruction par instruction, jamais exécuté comme du code ; pas de boucle, donc toujours fini.
 */
import { calculer, type Contexte } from "./evaluation.ts";
import { echec } from "./erreurs.ts";
import type { Jeton } from "./lexer.ts";
import { lecteurExpressions, type Noeud } from "./parser.ts";
import { exiger } from "./typage.ts";

export type Instruction =
  | { type: "affectation"; nom: string; valeur: Noeud; position: number }
  | { type: "si"; condition: Noeud; alors: Instruction[]; sinon: Instruction[]; position: number }
  | { type: "stop"; position: number };

/** Instruction exécutée, pour l'essai pas à pas : valeur donnée, condition (null = donnée manquante) ou arrêt. */
export type Etape = { position: number } & ({ type: "affectation"; nom: string; valeur: number | null } | { type: "si"; estVrai: boolean | null } | { type: "stop" });

export const RESULTAT_ALGORITHME = "J";
const VARIABLE_DE_TRAVAIL = /^(J|T\d\d)$/;
export const estVariableDeTravail = (nom: string) => VARIABLE_DE_TRAVAIL.test(nom) && nom !== "T00";

/** Un texte qui commence par une instruction est un algorithme, sinon une formule. */
export function estAlgorithme([premier]: readonly Jeton[]): boolean {
  return premier.type === "nom" && (["SI", "STOP"].includes(premier.valeur) || estVariableDeTravail(premier.valeur));
}

/** Construit la suite d'instructions ; J doit être calculé au moins une fois. */
export function analyserAlgorithme(jetons: Jeton[]): Instruction[] {
  const { courant, avancer, expression, imbrique, compter } = lecteurExpressions(jetons);
  const estMot = (...mots: string[]) => {
    const jeton = courant();
    return jeton.type === "nom" && mots.includes(jeton.valeur);
  };
  const attendreMot = (mot: string) => (estMot(mot) ? avancer() : echec("SYNTAXE", courant().position, mot));

  function bloc(...fins: string[]): Instruction[] {
    const instructions: Instruction[] = [];
    for (;;) {
      while (courant().type === "point_virgule") avancer();
      if (estMot(...fins)) return instructions;
      if (courant().type === "fin") {
        if (fins.length === 0) return instructions;
        echec("SYNTAXE", courant().position, "FINSI");
      }
      instructions.push(instruction());
    }
  }

  function instruction(): Instruction {
    const jeton = avancer();
    const { position } = jeton;
    compter(position);
    if (jeton.type !== "nom") return echec("SYNTAXE", position, "instruction");
    if (jeton.valeur === "STOP") return { type: "stop", position };
    if (jeton.valeur === "SI") return imbrique(position, () => condition(position));
    if (!estVariableDeTravail(jeton.valeur)) return echec("SYNTAXE", position, "instruction");
    const egal = courant();
    if (egal.type !== "operateur" || egal.valeur !== "=") echec("SYNTAXE", egal.position, "affectation");
    avancer();
    return { type: "affectation", nom: jeton.valeur, valeur: expression(), position };
  }

  function condition(position: number): Instruction {
    const test = expression();
    attendreMot("ALORS");
    const alors = bloc("SINON", "FINSI");
    const sinon = estMot("SINON") ? (avancer(), bloc("FINSI")) : [];
    attendreMot("FINSI");
    return { type: "si", condition: test, alors, sinon, position };
  }

  const instructions = bloc();
  if (!affectees(instructions).has(RESULTAT_ALGORITHME)) echec("SYNTAXE", undefined, "resultat");
  return instructions;
}

/** Variables de travail affectées quelque part : les seules qui peuvent être lues. */
function affectees(instructions: readonly Instruction[]): Set<string> {
  return new Set(
    instructions.flatMap((instruction) => {
      if (instruction.type === "affectation") return [instruction.nom];
      return instruction.type === "si" ? [...affectees([...instruction.alors, ...instruction.sinon])] : [];
    }),
  );
}

/** Toutes les expressions de l'algorithme, avec le type attendu de chacune. */
export function expressionsDe(instructions: readonly Instruction[]): { noeud: Noeud; attendu: "nombre" | "booleen" }[] {
  return instructions.flatMap((instruction) => {
    if (instruction.type === "affectation") return [{ noeud: instruction.valeur, attendu: "nombre" as const }];
    if (instruction.type === "stop") return [];
    return [{ noeud: instruction.condition, attendu: "booleen" as const }, ...expressionsDe([...instruction.alors, ...instruction.sinon])];
  });
}

/** Vérifie les types ; `variables` : variables du compteur (les variables de travail s'y ajoutent). */
export function verifierAlgorithme(instructions: readonly Instruction[], variables: ReadonlySet<string>): void {
  const connues = new Set([...variables, ...affectees(instructions)]);
  for (const { noeud, attendu } of expressionsDe(instructions)) exiger(noeud, attendu, connues);
}

/** Valeur de J ; null si une donnée manque (une condition inconnue rend tout le résultat inconnu). */
export function executerAlgorithme(instructions: readonly Instruction[], contexte: Contexte, etapes?: Etape[]): number | null {
  const valeurs = new Map(contexte.valeurs);
  for (const nom of affectees(instructions)) valeurs.set(nom, 0);
  const local = { ...contexte, valeurs };

  const executer = (suite: readonly Instruction[]): "suite" | "stop" | "inconnu" => {
    for (const instruction of suite) {
      const { position } = instruction;
      if (instruction.type === "stop") {
        etapes?.push({ type: "stop", position });
        return "stop";
      }
      if (instruction.type === "affectation") {
        const valeur = calculer(instruction.valeur, local) as number | null;
        valeurs.set(instruction.nom, valeur);
        etapes?.push({ type: "affectation", nom: instruction.nom, valeur, position });
        continue;
      }
      const condition = calculer(instruction.condition, local) as boolean | null;
      etapes?.push({ type: "si", estVrai: condition, position });
      if (condition === null) return "inconnu";
      const issue = executer(condition ? instruction.alors : instruction.sinon);
      if (issue !== "suite") return issue;
    }
    return "suite";
  };
  return executer(instructions) === "inconnu" ? null : (valeurs.get(RESULTAT_ALGORITHME) ?? null);
}
