import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { niveauxValidables, peutValiderDesDemandes, suiteDeLaDecision } from "./demandes-conges.ts";

const superAdmin = { estSuperAdmin: true, pages: [] };
const niveau1 = { estSuperAdmin: false, pages: ["validation_niveau_1"] };
const niveaux23 = { estSuperAdmin: false, pages: ["validation_niveau_2", "validation_niveau_3"] };
const sansDroit = { estSuperAdmin: false, pages: ["absences"] };

describe("niveaux de validation d'un compte", () => {
  it("lit les pages accordées, tous les niveaux pour le super administrateur", () => {
    assert.deepEqual(niveauxValidables(superAdmin), [1, 2, 3]);
    assert.deepEqual(niveauxValidables(niveau1), [1]);
    assert.deepEqual(niveauxValidables(niveaux23), [2, 3]);
    assert.equal(peutValiderDesDemandes(sansDroit), false);
  });
});

describe("suite d'une décision", () => {
  it("passe d'un niveau au suivant, puis devient validée au niveau 3", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 1 }, "validee", niveau1), { ok: true, statut: "en_attente", niveau: 2, estFinale: false });
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 2 }, "validee", niveaux23), { ok: true, statut: "en_attente", niveau: 3, estFinale: false });
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 3 }, "validee", niveaux23), { ok: true, statut: "validee", niveau: 3, estFinale: true });
  });

  it("s'arrête au niveau du refus", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 2 }, "refusee", superAdmin), { ok: true, statut: "refusee", niveau: 2, estFinale: false });
  });

  it("refuse un niveau non accordé, même plus haut", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 2 }, "validee", niveau1), { ok: false, erreur: "niveau_interdit" });
    assert.deepEqual(suiteDeLaDecision({ statut: "en_attente", niveau: 1 }, "validee", niveaux23), { ok: false, erreur: "niveau_interdit" });
  });

  it("refuse une demande déjà validée ou refusée", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "validee", niveau: 3 }, "validee", superAdmin), { ok: false, erreur: "deja_traitee" });
    assert.deepEqual(suiteDeLaDecision({ statut: "refusee", niveau: 1 }, "validee", superAdmin), { ok: false, erreur: "deja_traitee" });
  });
});
