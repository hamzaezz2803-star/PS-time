import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { conflitDEtat, conflitDeNiveau, niveauPropose, niveauVoisin, peutEchanger } from "./niveaux.ts";

const NIVEAUX = [
  { id: "service", ordre: 4 },
  { id: "organisme", ordre: 1 },
  { id: "direction", ordre: 2 },
  { id: "departement", ordre: 3 },
];
// OCP (organisme) > DOSI (direction) > Réseau (service).
const UNITES = [
  { id: "ocp", parentId: null, niveauId: "organisme", estActif: true },
  { id: "dosi", parentId: "ocp", niveauId: "direction", estActif: true },
  { id: "reseau", parentId: "dosi", niveauId: "service", estActif: true },
];

describe("niveauPropose", () => {
  it("propose le niveau le plus haut sans parent, sinon celui juste en dessous", () => {
    assert.equal(niveauPropose(NIVEAUX, null)?.id, "organisme");
    assert.equal(niveauPropose(NIVEAUX, "direction")?.id, "departement");
    assert.equal(niveauPropose(NIVEAUX, "service"), undefined);
  });
});

describe("conflitDeNiveau", () => {
  it("accepte un étage sauté (service sous une direction)", () => {
    assert.equal(conflitDeNiveau(UNITES, NIVEAUX, { parentId: "dosi", niveauId: "service" }), null);
  });
  it("refuse une unité au même niveau que son parent, ou plus haut", () => {
    assert.equal(conflitDeNiveau(UNITES, NIVEAUX, { parentId: "dosi", niveauId: "direction" }), "parent");
    assert.equal(conflitDeNiveau(UNITES, NIVEAUX, { parentId: "dosi", niveauId: "organisme" }), "parent");
  });
  it("refuse de descendre une unité au niveau de ses sous-unités", () => {
    assert.equal(conflitDeNiveau(UNITES, NIVEAUX, { id: "dosi", parentId: "ocp", niveauId: "service" }), "enfants");
    assert.equal(conflitDeNiveau(UNITES, NIVEAUX, { id: "dosi", parentId: "ocp", niveauId: "departement" }), null);
  });
});

describe("ordre des niveaux", () => {
  it("trouve le voisin du dessus et du dessous, rien aux deux bouts", () => {
    assert.equal(niveauVoisin(NIVEAUX, "direction", "monter")?.id, "organisme");
    assert.equal(niveauVoisin(NIVEAUX, "direction", "descendre")?.id, "departement");
    assert.equal(niveauVoisin(NIVEAUX, "organisme", "monter"), undefined);
    assert.equal(niveauVoisin(NIVEAUX, "service", "descendre"), undefined);
    assert.equal(niveauVoisin(NIVEAUX, "inconnu", "monter"), undefined);
  });
  it("refuse l'échange quand une unité d'un niveau est rattachée à l'autre", () => {
    assert.equal(peutEchanger(UNITES, "organisme", "direction"), false);
    assert.equal(peutEchanger(UNITES, "direction", "organisme"), false);
    assert.equal(peutEchanger(UNITES, "direction", "departement"), true);
  });
});

describe("conflitDEtat", () => {
  it("refuse de désactiver une unité qui a une sous-unité active ou un employé en poste", () => {
    assert.equal(conflitDEtat(UNITES, "dosi", false, 0), "enfants");
    assert.equal(conflitDEtat(UNITES, "reseau", false, 2), "employes");
    assert.equal(conflitDEtat(UNITES, "reseau", false, 0), null);
  });
  it("refuse de réactiver une unité dont le parent est désactivé", () => {
    const desactivees = UNITES.map((unite) => (unite.id === "ocp" ? unite : { ...unite, estActif: false }));
    assert.equal(conflitDEtat(desactivees, "reseau", true, 0), "parent");
    assert.equal(conflitDEtat(desactivees, "dosi", true, 0), null);
  });
});
