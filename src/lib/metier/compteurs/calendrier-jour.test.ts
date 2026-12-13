import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { anciennete, reperesDuJour } from "./calendrier-jour.ts";

describe("repères de calendrier d'une journée", () => {
  it("donne le jour, le mois et la semaine", () => {
    assert.deepEqual(reperesDuJour("2026-11-22"), { JOUR_SEMAINE: 7, JOUR_MOIS: 22, MOIS: 11, NUMERO_SEMAINE: 47 });
  });

  it("compte les mois et les années complets", () => {
    assert.deepEqual(anciennete("2024-12-13", "2026-12-12"), { ANCIENNETE_MOIS: 23, ANCIENNETE_ANNEES: 1 });
    assert.deepEqual(anciennete("2024-12-13", "2026-12-13"), { ANCIENNETE_MOIS: 24, ANCIENNETE_ANNEES: 2 });
    assert.equal(anciennete("2026-01-31", "2026-02-28").ANCIENNETE_MOIS, 1);
  });

  it("reste inconnue sans date d'embauche ou avant elle", () => {
    assert.equal(anciennete(null, "2026-12-13").ANCIENNETE_MOIS, null);
    assert.equal(anciennete("2027-01-01", "2026-12-13").ANCIENNETE_MOIS, null);
  });
});
