import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signatairesDeLUnite } from "./hierarchie.ts";

const ACTIFS = new Set(["amina", "khalid", "samira"]);
/** OCP > DOSI > Réseau, avec les responsables donnés. */
const arbre = (ocp: string | null, dosi: string | null, reseau: string | null) => [
  { id: "ocp", parentId: null, responsableId: ocp },
  { id: "dosi", parentId: "ocp", responsableId: dosi },
  { id: "reseau", parentId: "dosi", responsableId: reseau },
];

describe("signatairesDeLUnite", () => {
  it("donne le responsable de l'unité puis celui de l'unité parente", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", "khalid", "samira"), "reseau", ACTIFS), { n1: "samira", n2: "khalid" });
  });
  it("remonte jusqu'à une autre personne quand la même dirige deux unités", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", "samira", "samira"), "reseau", ACTIFS), { n1: "samira", n2: "amina" });
  });
  it("passe une unité parente sans responsable", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", null, "samira"), "reseau", ACTIFS), { n1: "samira", n2: "amina" });
  });
  it("laisse le N+1 vide quand l'unité n'a pas de responsable", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", "khalid", null), "reseau", ACTIFS), { n1: null, n2: "khalid" });
  });
  it("ignore un compte désactivé", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", "parti", "parti"), "reseau", ACTIFS), { n1: null, n2: "amina" });
  });
  it("n'a pas de N+2 tout en haut, ni de signataire pour une unité inconnue", () => {
    assert.deepEqual(signatairesDeLUnite(arbre("amina", null, null), "ocp", ACTIFS), { n1: "amina", n2: null });
    assert.deepEqual(signatairesDeLUnite(arbre("amina", null, null), "autre", ACTIFS), { n1: null, n2: null });
  });
  it("s'arrête si les unités forment une boucle", () => {
    const boucle = [{ id: "a", parentId: "b", responsableId: "amina" }, { id: "b", parentId: "a", responsableId: null }];
    assert.deepEqual(signatairesDeLUnite(boucle, "a", ACTIFS), { n1: "amina", n2: null });
  });
});
