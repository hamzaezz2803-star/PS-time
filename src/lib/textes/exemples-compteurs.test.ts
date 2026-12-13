import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { variablesPour } from "../metier/compteurs/variables.ts";
import { calculerFormule, compilerFormule } from "../metier/formules/formule.ts";
import { genererPlages } from "../metier/profil-horaire.ts";
import { EXEMPLES_COMPTEURS } from "./exemples-compteurs.ts";

// Horaire annoncé dans la documentation : 08:00 à 17:00, repas de 12:00 à 13:00.
const PLAGES = genererPlages({ debut: 480, fin: 1020, repas: { debut: 720, fin: 780 }, marge: 60 }) ?? [];

describe("exemples de la documentation des compteurs", () => {
  for (const { code, algorithme, essais } of EXEMPLES_COMPTEURS) {
    it(`${code} donne les résultats annoncés`, () => {
      assert.match(code, /^[A-Z0-9][A-Z0-9_-]{0,29}$/);
      const compilation = compilerFormule(algorithme, variablesPour());
      assert.ok(compilation.ok);
      for (const { cas, valeurs = {}, presence, resultat } of essais) {
        const presences = presence ? [presence] : null;
        assert.deepEqual(calculerFormule(compilation.formule, valeurs, { presences, presencesFinales: presences, plages: PLAGES }), { ok: true, valeur: resultat }, cas);
      }
    });
  }

  it("n'a pas deux fois le même identifiant", () => {
    assert.equal(new Set(EXEMPLES_COMPTEURS.map(({ code }) => code)).size, EXEMPLES_COMPTEURS.length);
  });
});
