import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { changeLaVersion, formaterMinutes, formaterValeur, nomCourt, resteAAdapter, type ChampsVersion } from "./format.ts";

describe("affichage des valeurs", () => {
  it("écrit les minutes en heures et minutes", () => {
    assert.equal(formaterMinutes(90), "1h 30");
    assert.equal(formaterMinutes(45), "0h 45");
    assert.equal(formaterMinutes(600), "10h 00");
    assert.equal(formaterMinutes(-75), "-1h 15");
    assert.equal(formaterMinutes(0.4), "0h 00");
    assert.equal(formaterMinutes(-0.4), "0h 00");
  });

  it("suit l'unité du compteur (virgule décimale)", () => {
    assert.equal(formaterValeur(7.5, "heures"), "7,5 h");
    assert.equal(formaterValeur(3, "jours"), "3 j");
    assert.equal(formaterValeur(85.257, "pourcentage"), "85,26 %");
    assert.equal(formaterValeur(12, "nombre"), "12");
    assert.equal(formaterValeur(125, "minutes"), "2h 05");
  });
});

describe("nom court", () => {
  it("écrit V01 pour la variation et C01 pour le cumul", () => {
    assert.equal(nomCourt(1, "V"), "V01");
    assert.equal(nomCourt(12, "C"), "C12");
    assert.equal(nomCourt(105, "V"), "V105");
  });
});

describe("versions", () => {
  it("crée une version seulement si la formule, l'unité ou le cumul changent", () => {
    const avant: ChampsVersion = { formule: "RETARD_MIN", unite: "minutes", remiseCumul: "MOIS", departDroit: null };
    assert.equal(changeLaVersion(avant, { ...avant }), false);
    assert.equal(changeLaVersion(avant, { ...avant, formule: "RETARD_MIN + 1" }), true);
    assert.equal(changeLaVersion(avant, { ...avant, unite: "heures" }), true);
    assert.equal(changeLaVersion(avant, { ...avant, remiseCumul: "ANNEE" }), true);
    assert.equal(changeLaVersion(avant, { ...avant, departDroit: "CP" }), true);
  });
});

describe("pack standard : compteur à adapter", () => {
  it("reste à adapter tant que la formule n'est pas réécrite", () => {
    assert.equal(resteAAdapter({ estAAdapter: true, formule: "0" }, "0"), true);
    assert.equal(resteAAdapter({ estAAdapter: true, formule: "0" }, " 0 "), true);
    assert.equal(resteAAdapter({ estAAdapter: true, formule: "0" }, "DUREE_TRAVAILLEE_MIN"), false);
    assert.equal(resteAAdapter({ estAAdapter: false, formule: "0" }, "0"), false);
  });
});
