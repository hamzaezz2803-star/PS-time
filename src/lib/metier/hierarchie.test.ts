import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ecrireNiveaux, lireNiveaux, niveauDuSignataire, signatairesDeLUnite } from "./hierarchie.ts";

const ACTIFS = new Set(["amina", "khalid", "samira"]);
/** OCP > DOSI > Réseau, avec les responsables donnés. */
const arbre = (ocp: string | null, dosi: string | null, reseau: string | null) => [
  { id: "ocp", parentId: null, responsableId: ocp },
  { id: "dosi", parentId: "ocp", responsableId: dosi },
  { id: "reseau", parentId: "dosi", responsableId: reseau },
];
const niveaux = (entrees: Record<string, number[]>) => new Map(Object.entries(entrees).map(([compte, liste]) => [compte, new Set(liste)]));
/** Trois premiers niveaux seulement, pour la lisibilité. */
const trois = (signataires: readonly (string | null)[]) => signataires.slice(0, 3);

describe("signatairesDeLUnite", () => {
  it("donne N+1, N+2, N+3 en remontant les unités selon les niveaux cochés", () => {
    const resultat = signatairesDeLUnite(arbre("amina", "khalid", "samira"), "reseau", ACTIFS, niveaux({ samira: [1], khalid: [2], amina: [3] }));
    assert.deepEqual(trois(resultat), ["samira", "khalid", "amina"]);
    assert.equal(resultat.length, 10);
  });
  it("prend le premier responsable qui a le niveau, en sautant ceux qui ne l'ont pas", () => {
    assert.deepEqual(trois(signatairesDeLUnite(arbre("amina", "khalid", "samira"), "reseau", ACTIFS, niveaux({ samira: [1], amina: [2] }))), ["samira", "amina", null]);
  });
  it("ne donne jamais deux niveaux à la même personne", () => {
    assert.deepEqual(trois(signatairesDeLUnite(arbre("amina", "khalid", "samira"), "reseau", ACTIFS, niveaux({ samira: [1, 2], khalid: [1, 2] }))), ["samira", "khalid", null]);
  });
  it("ignore un compte désactivé ou sans niveau", () => {
    assert.deepEqual(trois(signatairesDeLUnite(arbre("amina", "parti", null), "reseau", ACTIFS, niveaux({ parti: [1], amina: [1] }))), ["amina", null, null]);
  });
  it("ne trouve personne pour une unité inconnue, et s'arrête sur une boucle", () => {
    assert.deepEqual(trois(signatairesDeLUnite(arbre("amina", null, null), "autre", ACTIFS, niveaux({ amina: [1] }))), [null, null, null]);
    const boucle = [{ id: "a", parentId: "b", responsableId: "amina" }, { id: "b", parentId: "a", responsableId: null }];
    assert.deepEqual(trois(signatairesDeLUnite(boucle, "a", ACTIFS, niveaux({ amina: [1] }))), ["amina", null, null]);
  });
});

describe("niveauDuSignataire", () => {
  it("lit le niveau de n1 à n10, null pour un compte", () => {
    assert.equal(niveauDuSignataire("n1"), 1);
    assert.equal(niveauDuSignataire("n10"), 10);
    assert.equal(niveauDuSignataire("compte"), null);
  });
});

describe("niveaux d'un compte", () => {
  it("se lisent et s'écrivent dans l'ordre, sans doublon ni valeur hors limites", () => {
    assert.deepEqual([...lireNiveaux("1,3,10")], [1, 3, 10]);
    assert.deepEqual([...lireNiveaux("")], []);
    assert.equal(ecrireNiveaux([10, 2, 2, 11, 0]), "2,10");
  });
});
