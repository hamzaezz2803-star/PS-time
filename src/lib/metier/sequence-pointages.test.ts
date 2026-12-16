import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { controlerJournee, couplesDuJour, etatAutomatique, incoherence, minuteDeService, tempsParJour } from "./sequence-pointages.ts";

const h = (heures: number) => heures * 60;
const p = (heures: number, etat: string) => ({ instant: h(heures), minutes: h(heures), etat });

describe("etatAutomatique", () => {
  it("propose Entrée, Sortie, Entrée, Sortie dans l'ordre de la journée", () => {
    assert.equal(etatAutomatique([], h(8)), "entree");
    assert.equal(etatAutomatique([p(8, "entree")], h(12)), "sortie");
    assert.equal(etatAutomatique([p(8, "entree"), p(12, "sortie")], h(13)), "entree");
    assert.equal(etatAutomatique([p(8, "entree"), p(12, "sortie"), p(13, "entree")], h(17)), "sortie");
  });

  it("se règle sur le pointage juste avant l'heure choisie (oubli du matin saisi après coup)", () => {
    assert.equal(etatAutomatique([p(12, "sortie")], h(8)), "entree");
  });

  it("ignore les pauses, missions et heures sup.", () => {
    assert.equal(etatAutomatique([p(8, "entree"), p(10, "debut_pause"), p(10.25, "fin_pause")], h(12)), "sortie");
  });
});

describe("incoherence", () => {
  const journee = [p(8, "entree"), p(12, "sortie")];

  it("accepte une séquence qui alterne", () => {
    assert.equal(incoherence(journee, p(13, "entree")), null);
    assert.equal(incoherence([...journee, p(13, "entree")], p(17, "sortie")), null);
  });

  it("refuse deux entrées ou deux sorties de suite", () => {
    assert.equal(incoherence(journee, p(9, "entree")), "deux_entrees");
    assert.equal(incoherence(journee, p(10, "sortie")), "deux_sorties");
    assert.equal(incoherence(journee, p(13, "sortie")), "deux_sorties");
  });

  it("refuse une sortie sans entrée avant elle", () => {
    assert.equal(incoherence([], p(12, "sortie")), "sortie_sans_entree");
  });

  it("ne contrôle pas les autres états", () => {
    assert.equal(incoherence(journee, p(10, "debut_pause")), null);
  });
});

describe("couplesDuJour", () => {
  it("numérote les couples entrée / sortie", () => {
    const couples = couplesDuJour([p(8, "entree"), p(12, "sortie"), p(13, "entree"), p(17, "sortie")]);
    assert.deepEqual(couples.map((c) => [c.numero, c.entree?.minutes, c.sortie?.minutes, c.dureeMinutes]), [
      [1, h(8), h(12), h(4)],
      [2, h(13), h(17), h(4)],
    ]);
  });

  it("garde une entrée sans sortie et une sortie sans entrée", () => {
    const couples = couplesDuJour([p(12, "sortie"), p(13, "entree")]);
    assert.deepEqual(couples.map((c) => [c.entree?.minutes ?? null, c.sortie?.minutes ?? null, c.dureeMinutes]), [
      [null, h(12), null],
      [h(13), null, null],
    ]);
  });

  it("coupe un service de nuit à minuit par une sortie à 23:59 et une entrée à 00:00 automatiques", () => {
    const couples = couplesDuJour([p(22, "entree"), p(30, "sortie")]);
    assert.deepEqual(
      couples.map((c) => [c.entree?.minutes, c.entree?.estAutomatique, c.sortie?.minutes, c.sortie?.estAutomatique, c.dureeMinutes]),
      [
        [h(22), false, h(24) - 1, true, h(2)],
        [h(24), true, h(30), false, h(6)],
      ],
    );
    // Aucune minute perdue : 8 h en tout, 2 h le jour même et 6 h le lendemain.
    assert.deepEqual(tempsParJour(couples), { jour: h(2), lendemain: h(6) });
  });

  it("coupe une entrée de nuit sans sortie seulement si minuit est passé", () => {
    assert.equal(couplesDuJour([p(22, "entree")]).length, 1);
    const coupes = couplesDuJour([p(22, "entree")], true);
    assert.deepEqual(coupes.map((c) => [c.entree?.minutes, c.sortie?.minutes ?? null]), [
      [h(22), h(24) - 1],
      [h(24), null],
    ]);
  });

  it("ne coupe pas un couple qui finit à minuit pile", () => {
    assert.equal(couplesDuJour([p(16, "entree"), p(24, "sortie")]).length, 1);
  });
});

describe("controlerJournee", () => {
  const journee = (...heures: number[]) => heures.map((heure, index) => p(heure, index % 2 === 0 ? "entree" : "sortie"));

  it("accepte une journée complète saisie d'un coup", () => {
    assert.equal(controlerJournee([], journee(8, 12, 13, 17)), null);
  });

  it("complète les pointages déjà là (pause oubliée)", () => {
    assert.equal(controlerJournee(journee(8, 17), [p(12, "sortie"), p(13, "entree")]), null);
  });

  it("refuse des heures qui ne se suivent pas", () => {
    assert.deepEqual(controlerJournee([], journee(8, 12, 11, 17)), { index: 2, raison: "ordre" });
  });

  it("refuse une heure déjà pointée", () => {
    assert.deepEqual(controlerJournee(journee(8), [p(8, "sortie")]), { index: 0, raison: "deja_pointe" });
  });

  it("refuse une séquence incohérente avec l'existant", () => {
    assert.deepEqual(controlerJournee(journee(8, 12), [p(9, "entree")]), { index: 0, raison: "deux_entrees" });
    assert.deepEqual(controlerJournee([], [p(12, "sortie")]), { index: 0, raison: "sortie_sans_entree" });
    assert.deepEqual(controlerJournee([], [p(8, "entree"), p(12, "sortie"), p(17, "sortie")]), { index: 1, raison: "deux_sorties" });
  });
});

describe("minuteDeService", () => {
  it("place après minuit les heures d'un service de nuit avant le seuil", () => {
    assert.equal(minuteDeService(h(22), h(10)), h(22));
    assert.equal(minuteDeService(h(6), h(10)), h(30));
  });

  it("garde l'heure telle quelle sans service de nuit", () => {
    assert.equal(minuteDeService(h(6), null), h(6));
  });
});
