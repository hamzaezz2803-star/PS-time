import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lirePeriodeSuivi, repartir } from "./suivi-utilisateurs.ts";

describe("lirePeriodeSuivi", () => {
  it("garde une période proposée", () => {
    assert.equal(lirePeriodeSuivi("7"), 7);
    assert.equal(lirePeriodeSuivi("90"), 90);
  });

  it("reprend 30 jours pour une valeur absente ou inconnue", () => {
    assert.equal(lirePeriodeSuivi(undefined), 30);
    assert.equal(lirePeriodeSuivi("365"), 30);
    assert.equal(lirePeriodeSuivi("abc"), 30);
  });
});

describe("repartir", () => {
  const ordre = ["creation", "modification", "suppression"] as const;

  it("trie par fréquence, retire les vides et calcule les pourcentages", () => {
    assert.deepEqual(repartir({ creation: 1, modification: 3, suppression: 0 }, ordre), [
      { cle: "modification", total: 3, pourcentage: 75 },
      { cle: "creation", total: 1, pourcentage: 25 },
    ]);
  });

  it("garde l'ordre donné à égalité", () => {
    assert.deepEqual(repartir({ creation: 2, modification: 2, suppression: 0 }, ordre).map((part) => part.cle), ["creation", "modification"]);
  });

  it("ne renvoie rien sans aucune action", () => {
    assert.deepEqual(repartir({ creation: 0, modification: 0, suppression: 0 }, ordre), []);
  });
});
