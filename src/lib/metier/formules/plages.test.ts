import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { genererPlages } from "../profil-horaire.ts";
import { absenceLue, presenceLue, type JourneeLue } from "./plages.ts";

const h = (heures: number, minutes = 0) => heures * 60 + minutes;
const PLAGES = genererPlages({ debut: h(8), fin: h(18), repas: { debut: h(12), fin: h(14) }, marge: 60 }) ?? [];
const journee = (presences: JourneeLue["presences"], presencesFinales = presences): JourneeLue => ({ presences, presencesFinales, plages: PLAGES });
const JOURNEE = journee([{ debut: h(7, 30), fin: h(12, 20) }, { debut: h(14, 15), fin: h(18, 45) }]);

describe("PRES et ABSENCE dans un type de plage", () => {
  it("mesure la présence dans chaque type de plage", () => {
    assert.equal(presenceLue(JOURNEE, 0, h(24), null), 560);
    assert.equal(presenceLue(JOURNEE, 0, h(24), "FIXE"), 465);
    assert.equal(presenceLue(JOURNEE, 0, h(24), "EXTREMITE"), 75);
    assert.equal(presenceLue(JOURNEE, 0, h(24), "REPAS"), 20);
    assert.equal(presenceLue(JOURNEE, h(17), h(24), "FIXE"), 60);
    assert.equal(presenceLue(JOURNEE, h(18), h(8), null), 0);
  });

  it("mesure l'absence, dans les plages fixes par défaut", () => {
    assert.equal(absenceLue(JOURNEE, 0, h(24), null), 15);
    assert.equal(absenceLue(JOURNEE, 0, h(24), "REPAS"), 100);
    assert.equal(absenceLue(journee(null, []), 0, h(24), null), 480);
    assert.equal(absenceLue({ ...JOURNEE, plages: [] }, 0, h(24), null), 0);
  });

  it("reste inconnue s'il manque un pointage", () => {
    assert.equal(presenceLue(journee(null), 0, h(24), "FIXE"), null);
    assert.equal(absenceLue(journee(null), 0, h(24), null), null);
  });
});
