import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MODELES_ALGORITHME, messageErreurFormule } from "../../textes/formules.ts";
import { variablesPour } from "../compteurs/variables.ts";
import { AUCUN_CODE } from "../compteurs/variables-evenements.ts";
import { colorerFormule } from "./coloration.ts";
import { calculerFormule, compilerFormule } from "./formule.ts";

const VARIABLES = variablesPour(AUCUN_CODE);
const calculer = (texte: string, valeurs: Record<string, number | null> = {}, presences: { debut: number; fin: number }[] | null = null) => {
  const compilation = compilerFormule(texte, VARIABLES);
  assert.ok(compilation.ok, compilation.ok ? "" : messageErreurFormule(compilation.erreur, texte));
  return calculerFormule(compilation.formule, valeurs, presences);
};
const erreur = (texte: string) => {
  const compilation = compilerFormule(texte, VARIABLES);
  return compilation.ok ? null : messageErreurFormule(compilation.erreur, texte);
};
const RETARD = "{ Au-delà de 10 min }\nSI RETARD_MIN > 00:10 ALORS\n  T01 = RETARD_MIN - 00:10 ;\n  J = T01 * 2\nSINON\n  J = 0\nFINSI";

describe("algorithme d'un compteur", () => {
  it("suit la branche vraie ou fausse", () => {
    assert.deepEqual(calculer(RETARD, { RETARD_MIN: 25 }), { ok: true, valeur: 30 });
    assert.deepEqual(calculer(RETARD, { RETARD_MIN: 5 }), { ok: true, valeur: 0 });
  });

  it("imbrique les SI, accepte ET, OU, NON et s'arrête à STOP", () => {
    const texte = "J = 1\nSI PRESENT = 1 ET NON (JOUR_REPOS = 1 OU JOUR_FERIE = 1) ALORS\n  SI RETARD_MIN > 0 ALORS J = 2 STOP FINSI\n  J = 3\nFINSI\nJ = J + 10";
    assert.deepEqual(calculer(texte, { PRESENT: 1, JOUR_REPOS: 0, JOUR_FERIE: 0, RETARD_MIN: 4 }), { ok: true, valeur: 2 });
    assert.deepEqual(calculer(texte, { PRESENT: 1, JOUR_REPOS: 0, JOUR_FERIE: 0, RETARD_MIN: 0 }), { ok: true, valeur: 13 });
    assert.deepEqual(calculer(texte, { PRESENT: 0, JOUR_REPOS: 0, JOUR_FERIE: 0, RETARD_MIN: 0 }), { ok: true, valeur: 11 });
  });

  it("ne remplace jamais une donnée manquante par 0", () => {
    const resultat = calculer(RETARD, { RETARD_MIN: null });
    assert.deepEqual(resultat, { ok: false, erreur: { code: "DONNEE_MANQUANTE", variables: ["RETARD_MIN"] } });
    assert.equal(calculer("J = DUREE_PREVUE_MIN", {}).ok, false);
  });

  it("mesure une présence entre deux heures, nuit comprise", () => {
    assert.deepEqual(calculer("J = PRES(21:00, 30:00)", {}, [{ debut: 1200, fin: 1740 }]), { ok: true, valeur: 480 });
    assert.equal(calculer("J = PRES(21:00, 30:00)", {}, null).ok, false);
  });

  it("refuse un algorithme mal écrit, avec la ligne", () => {
    assert.match(erreur("SI RETARD_MIN > 5 ALORS\n  J = 1") ?? "", /FINSI/);
    assert.match(erreur("SI RETARD_MIN > 5\n  J = 1\nFINSI") ?? "", /ALORS.*ligne 2, caractère 3/);
    assert.match(erreur("T01 = 5") ?? "", /J = \.\.\./);
    assert.match(erreur("J = T02") ?? "", /T02/);
    assert.match(erreur("J = RETARD_MIN > 5") ?? "", /un nombre/);
    assert.match(erreur("J = 1\nRETARD_MIN = 2") ?? "", /instruction/);
    assert.match(erreur("{ jamais fermé\nJ = 1") ?? "", /commentaire/);
    assert.match(erreur("{ vide }") ?? "", /Saisissez/);
    assert.match(erreur("SI ".repeat(60)) ?? "", /./);
  });

  it("garde les formules existantes", () => {
    assert.deepEqual(calculer("IF(RETARD_MIN > 5 OR FALSE, RETARD_MIN, 0)", { RETARD_MIN: 8 }), { ok: true, valeur: 8 });
  });

  it("propose des modèles valides", () => {
    for (const { nom, texte } of MODELES_ALGORITHME) assert.equal(erreur(texte), null, nom);
  });

  it("colore sans changer le texte", () => {
    const morceaux = colorerFormule(RETARD, new Set(VARIABLES));
    assert.equal(morceaux.map(({ texte }) => texte).join(""), RETARD);
    assert.ok(morceaux.every(({ type }) => type !== "invalide" && type !== "variable_inconnue"));
  });
});
