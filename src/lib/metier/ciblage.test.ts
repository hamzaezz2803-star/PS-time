import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { employesDeLaSelection, estAppliqueLeJour, estConcerne, estDejaCouverte, situationEmploye, type RegleCiblee } from "./ciblage.ts";

const departements = [
  { id: "usine", nom: "Usine", parentId: null },
  { id: "atelier", nom: "Atelier", parentId: "usine" },
  { id: "bureau", nom: "Bureau", parentId: null },
];
const karim = situationEmploye({ id: "karim", groupeId: "nuit", departementId: "atelier" }, departements);
const salma = situationEmploye({ id: "salma", groupeId: null, departementId: "bureau" }, departements);

const regle = (champs: Partial<RegleCiblee>): RegleCiblee => ({ employeId: null, groupeId: null, departementId: null, dateDebut: "2026-12-01", dateFin: null, joursApplication: "1234567", ...champs });

describe("ciblage", () => {
  it("sans aucune règle, tout le monde est concerné tous les jours", () => {
    assert.equal(estConcerne([], salma, "2020-01-01"), true);
    assert.equal(estAppliqueLeJour([], salma, "2026-12-13"), true);
  });

  it("dès qu'il y a une règle, seules ses cibles sont concernées", () => {
    assert.equal(estConcerne([regle({ employeId: "karim" })], karim, "2026-12-10"), true);
    assert.equal(estConcerne([regle({ employeId: "karim" })], salma, "2026-12-10"), false);
    assert.equal(estConcerne([regle({ groupeId: "nuit" })], karim, "2026-12-10"), true);
    assert.equal(estConcerne([regle({ groupeId: "nuit" })], salma, "2026-12-10"), false);
  });

  it("un département compte avec ses sous-départements, jamais l'inverse", () => {
    assert.equal(estConcerne([regle({ departementId: "usine" })], karim, "2026-12-10"), true);
    const chef = situationEmploye({ id: "chef", groupeId: null, departementId: "usine" }, departements);
    assert.equal(estConcerne([regle({ departementId: "atelier" })], chef, "2026-12-10"), false);
  });

  it("respecte les dates, bornes comprises", () => {
    const regles = [regle({ employeId: "karim", dateFin: "2026-12-31" })];
    assert.deepEqual(["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"].map((jour) => estConcerne(regles, karim, jour)), [false, true, true, false]);
  });

  it("respecte les jours d'application (le 13/12/2026 est un dimanche)", () => {
    const regles = [regle({ employeId: "karim", joursApplication: "12345" })];
    assert.equal(estAppliqueLeJour(regles, karim, "2026-12-11"), true);
    assert.equal(estAppliqueLeJour(regles, karim, "2026-12-13"), false);
    assert.equal(estConcerne(regles, karim, "2026-12-13"), true);
    // Plusieurs règles s'ajoutent.
    assert.equal(estAppliqueLeJour([...regles, regle({ groupeId: "nuit", joursApplication: "7" })], karim, "2026-12-13"), true);
  });

  it("reconnaît une règle déjà couverte par une autre", () => {
    const existantes = [regle({ employeId: "karim", dateFin: "2026-12-31", joursApplication: "12345" })];
    assert.equal(estDejaCouverte(regle({ employeId: "karim", dateDebut: "2026-12-05", dateFin: "2026-12-10", joursApplication: "15" }), existantes), true);
    assert.equal(estDejaCouverte(regle({ employeId: "karim", joursApplication: "15" }), existantes), false);
    assert.equal(estDejaCouverte(regle({ employeId: "karim", dateFin: "2026-12-31", joursApplication: "67" }), existantes), false);
    assert.equal(estDejaCouverte(regle({ groupeId: "nuit", dateFin: "2026-12-31", joursApplication: "1" }), existantes), false);
  });
});

describe("employesDeLaSelection", () => {
  const unites = [{ id: "ocp", parentId: null, nom: "OCP" }, { id: "dosi", parentId: "ocp", nom: "DOSI" }, { id: "rh", parentId: "ocp", nom: "RH" }];
  const equipe = [
    { id: "a", departementId: "dosi", groupeId: null },
    { id: "b", departementId: "rh", groupeId: "nuit" },
    { id: "c", departementId: "rh", groupeId: null },
  ];
  const vide = { departements: new Set<string>(), groupes: new Set<string>(), employes: new Set<string>() };
  const ids = (selection: typeof vide) => employesDeLaSelection(selection, equipe, unites).map(({ id }) => id);

  it("réunit unités (sous-unités comprises), groupes et employés, sans doublon", () => {
    assert.deepEqual(ids(vide), []);
    assert.deepEqual(ids({ ...vide, departements: new Set(["ocp"]) }), ["a", "b", "c"]);
    assert.deepEqual(ids({ ...vide, groupes: new Set(["nuit"]), employes: new Set(["a", "b"]) }), ["a", "b"]);
  });
});
