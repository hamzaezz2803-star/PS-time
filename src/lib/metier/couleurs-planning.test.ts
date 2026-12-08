import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUCUNE_COULEUR_CHOISIE, codesColoresAffiches, couleursParDefaut, lireChoixCouleurs, resoudreCouleur, SANS_COULEUR, teinteDuJour, texteLisible, type CouleursPlanning } from "./couleurs-planning.ts";

const COULEURS: CouleursPlanning = {
  evenements: new Map([["MAL", { fond: "#fee2e2", texte: "#b91c1c", nom: "Maladie" }]]),
  profils: new Map([["J8", { fond: "#dbeafe", texte: null, nom: "Journée de 8 h" }]]),
  defauts: { ...AUCUNE_COULEUR_CHOISIE.defauts, presence: { fond: "#115e59", texte: "#ffffff" } },
};
const conge = { code: "CA", type: "absence" as const };
const maladie = { code: "MAL", type: "absence" as const };
const mission = { code: "MIS", type: "presence" as const };

describe("resoudreCouleur", () => {
  it("prend le fond et le texte du code, sinon ceux de la catégorie", () => {
    assert.deepEqual(resoudreCouleur({ fond: "#fee2e2", texte: "#b91c1c" }, SANS_COULEUR), { fond: "#fee2e2", texte: "#b91c1c" });
    assert.deepEqual(resoudreCouleur(undefined, { fond: "#115e59", texte: "#ffffff" }), { fond: "#115e59", texte: "#ffffff" });
    assert.equal(resoudreCouleur(undefined, SANS_COULEUR), null);
  });

  it("ne garde pas le texte de la catégorie sous le fond propre du code", () => {
    assert.deepEqual(resoudreCouleur({ fond: "#000000", texte: null }, { fond: "#ffffff", texte: "#000000" }), { fond: "#000000", texte: "#ffffff" });
  });

  it("remplace un texte illisible par le plus lisible", () => {
    assert.deepEqual(resoudreCouleur({ fond: "#ffffff", texte: "#eeeeee" }, SANS_COULEUR), { fond: "#ffffff", texte: "#0f1b33" });
    assert.equal(texteLisible("#0a2463"), "#ffffff");
  });
});

describe("teinteDuJour", () => {
  it("prend la couleur du code retenu, puis celle de sa catégorie", () => {
    assert.deepEqual(teinteDuJour({ evenement: maladie, profilCode: "J8", estSansPlanning: false }, COULEURS), { fond: "#fee2e2", texte: "#b91c1c" });
    assert.deepEqual(teinteDuJour({ evenement: null, profilCode: "J8", estSansPlanning: false }, COULEURS), { fond: "#dbeafe", texte: "#0f1b33" });
    assert.deepEqual(teinteDuJour({ evenement: mission, profilCode: null, estSansPlanning: false }, COULEURS), { fond: "#115e59", texte: "#ffffff" });
  });

  it("garde la couleur d'origine quand rien n'est choisi", () => {
    assert.equal(teinteDuJour({ evenement: conge, profilCode: "J8", estSansPlanning: false }, COULEURS), "orange");
    assert.equal(teinteDuJour({ evenement: null, profilCode: "M7", estSansPlanning: false }, COULEURS), "travail");
    assert.equal(teinteDuJour({ evenement: null, profilCode: null, estSansPlanning: false }, AUCUNE_COULEUR_CHOISIE), "vert");
  });

  it("ne confond jamais un jour sans affectation avec un repos", () => {
    const avecRepos = { ...COULEURS, defauts: { ...COULEURS.defauts, repos: { fond: "#dcfce7", texte: null } } };
    assert.equal(teinteDuJour({ evenement: null, profilCode: null, estSansPlanning: true }, avecRepos), "sans_planning");
    assert.deepEqual(teinteDuJour({ evenement: null, profilCode: null, estSansPlanning: false }, avecRepos), { fond: "#dcfce7", texte: "#0f1b33" });
  });
});

describe("couleursParDefaut", () => {
  it("donne la couleur de chaque catégorie, null sans choix", () => {
    assert.deepEqual(couleursParDefaut(COULEURS), { absence: null, presence: { fond: "#115e59", texte: "#ffffff" }, travail: null, repos: null });
  });
});

describe("codesColoresAffiches", () => {
  it("liste une fois chaque code à couleur propre affiché, événements d'abord", () => {
    const jours = [
      { evenement: null, profilCode: "J8", estSansPlanning: false },
      { evenement: maladie, profilCode: "J8", estSansPlanning: false },
      { evenement: mission, profilCode: "J8", estSansPlanning: false },
      { evenement: conge, profilCode: null, estSansPlanning: false },
    ];
    assert.deepEqual(codesColoresAffiches(jours, COULEURS), [
      { genre: "evenement", code: "MAL", nom: "Maladie", couleur: { fond: "#fee2e2", texte: "#b91c1c" } },
      { genre: "profil", code: "J8", nom: "Journée de 8 h", couleur: { fond: "#dbeafe", texte: "#0f1b33" } },
    ]);
  });
});

describe("lireChoixCouleurs", () => {
  const ID = "00000000-0000-4000-8000-000000000001";

  it("lit le fond et le texte des codes et des catégories, vide = aucune", () => {
    const resultat = lireChoixCouleurs(
      [[`evenement:${ID}:fond`, "#FEE2E2"], [`evenement:${ID}:texte`, ""], ["defaut:repos:fond", "#dcfce7"], ["$ACTION_ID_abc", "x"]],
      10,
    );
    assert.deepEqual(resultat, {
      ok: true,
      choix: [
        { genre: "evenement", id: ID, fond: "#fee2e2", texte: null },
        { genre: "defaut", id: "repos", fond: "#dcfce7", texte: null },
      ],
    });
  });

  it("refuse une couleur, un identifiant ou une catégorie invalide", () => {
    assert.deepEqual(lireChoixCouleurs([[`evenement:${ID}:fond`, "rouge"]], 10), { ok: false, erreur: "invalide" });
    assert.deepEqual(lireChoixCouleurs([["profil:1 OR 1=1:fond", "#ffffff"]], 10), { ok: false, erreur: "invalide" });
    assert.deepEqual(lireChoixCouleurs([["defaut:astreinte:fond", "#ffffff"]], 10), { ok: false, erreur: "invalide" });
  });

  it("refuse un texte illisible sur son fond", () => {
    assert.deepEqual(lireChoixCouleurs([[`profil:${ID}:fond`, "#ffffff"], [`profil:${ID}:texte`, "#ffff00"]], 10), { ok: false, erreur: "illisible" });
  });

  it("refuse un envoi trop long", () => {
    assert.deepEqual(lireChoixCouleurs([[`evenement:${ID}:fond`, "#ffffff"], [`profil:${ID}:fond`, "#ffffff"]], 1), { ok: false, erreur: "trop" });
  });
});
