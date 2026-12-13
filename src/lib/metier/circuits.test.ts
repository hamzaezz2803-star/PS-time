import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aUnSignataireEnDouble, circuitApplicable, deplacerElement, resoudreEtapes, type EtapeCircuit } from "./circuits.ts";

const UNITES = [
  { id: "ocp", parentId: null },
  { id: "dosi", parentId: "ocp" },
  { id: "reseau", parentId: "dosi" },
];
const circuit = (id: string, departementId: string | null, evenementId: string | null) => ({ id, departementId, evenementId });
const DEFAUT = circuit("defaut", null, null);
const idDe = (circuits: ReturnType<typeof circuit>[], unite: string, evenement: string | null) => circuitApplicable(circuits, UNITES, unite, evenement)?.id;

describe("circuitApplicable", () => {
  it("prend le circuit par défaut sans autre circuit", () => {
    assert.equal(idDe([DEFAUT], "reseau", "conge"), "defaut");
  });
  it("hérite de l'unité parente la plus proche", () => {
    const circuits = [DEFAUT, circuit("ocp", "ocp", null), circuit("dosi", "dosi", null)];
    assert.equal(idDe(circuits, "reseau", "conge"), "dosi");
    assert.equal(idDe(circuits, "ocp", "conge"), "ocp");
  });
  it("préfère l'événement dans la même unité", () => {
    const circuits = [DEFAUT, circuit("tous", "dosi", null), circuit("conge", "dosi", "conge")];
    assert.equal(idDe(circuits, "reseau", "conge"), "conge");
    assert.equal(idDe(circuits, "reseau", "maladie"), "tous");
    assert.equal(idDe(circuits, "reseau", null), "tous");
  });
  it("préfère l'unité proche à un événement fixé plus haut", () => {
    assert.equal(idDe([DEFAUT, circuit("service", "reseau", null), circuit("haut", "ocp", "conge")], "reseau", "conge"), "service");
  });
  it("utilise le circuit d'un événement valable pour toutes les unités avant le défaut", () => {
    assert.equal(idDe([DEFAUT, circuit("partout", null, "conge")], "reseau", "conge"), "partout");
  });
  it("s'arrête si les unités forment une boucle", () => {
    assert.equal(circuitApplicable([DEFAUT], [{ id: "a", parentId: "b" }, { id: "b", parentId: "a" }], "a", null)?.id, "defaut");
  });
});

const ACTIFS = new Set(["amina", "khalid"]);
const etape = (signataire: EtapeCircuit["signataire"], estObligatoire = true, compteId: string | null = null): EtapeCircuit => ({ signataire, compteId, estObligatoire });

describe("resoudreEtapes", () => {
  it("donne le signataire de chaque étape dans l'ordre", () => {
    assert.deepEqual(resoudreEtapes([etape("n1"), etape("n2"), etape("rh")], { n1: "amina", n2: "khalid" }, ACTIFS), [
      { signataire: "n1", par: "compte", compteId: "amina" },
      { signataire: "n2", par: "compte", compteId: "khalid" },
      { signataire: "rh", par: "rh" },
    ]);
  });
  it("confie à la RH une étape obligatoire sans titulaire et passe une étape facultative", () => {
    assert.deepEqual(resoudreEtapes([etape("n1"), etape("n2", false), etape("rh")], { n1: null, n2: null }, ACTIFS).map(({ par }) => par), ["rh", "passee", "rh"]);
  });
  it("ignore un compte désactivé ou supprimé", () => {
    assert.deepEqual(resoudreEtapes([etape("compte", true, "parti"), etape("compte", false), etape("compte", true, "amina")], { n1: null, n2: null }, ACTIFS).map(({ par }) => par), ["rh", "passee", "compte"]);
  });
  it("laisse la RH décider quand toutes les étapes sont passées", () => {
    assert.deepEqual(resoudreEtapes([etape("n1", false)], { n1: null, n2: null }, ACTIFS), [{ signataire: "n1", par: "passee" }, { signataire: "rh", par: "rh" }]);
  });
});

describe("étapes saisies", () => {
  it("repère un signataire en double", () => {
    assert.equal(aUnSignataireEnDouble([etape("n1"), etape("rh"), etape("compte", true, "amina"), etape("compte", true, "khalid")]), false);
    assert.equal(aUnSignataireEnDouble([etape("n1"), etape("n1", false)]), true);
    assert.equal(aUnSignataireEnDouble([etape("compte", true, "amina"), etape("compte", false, "amina")]), true);
  });
  it("déplace une étape sans perdre les autres", () => {
    assert.deepEqual(deplacerElement(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
    assert.deepEqual(deplacerElement(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
    assert.deepEqual(deplacerElement(["a", "b"], 1, 2), ["a", "b"]);
  });
});
