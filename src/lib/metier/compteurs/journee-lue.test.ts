import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculerJours } from "./calcul.ts";
import { journeeLue } from "./journee-lue.ts";
import type { JourService } from "./variables.ts";

const HORAIRE = { debutPrevu: 480, finPrevue: 960, dureePrevue: 480, estBadge: true };
const jour = (pointages: number[], reste: Partial<JourService> = {}): JourService => ({ jour: "2026-11-16", horaire: HORAIRE, pointages, ...reste });

describe("journée lue par PRES et ABSENCE", () => {
  it("compte absent toute la journée sans aucun pointage, une fois la journée finie", () => {
    assert.deepEqual(journeeLue(jour([])).presencesFinales, []);
    assert.equal(journeeLue(jour([], { estHorsDecompte: true })).presencesFinales, null);
    assert.equal(journeeLue(jour([480])).presencesFinales, null);
  });

  it("présume présent un profil non badgé", () => {
    assert.deepEqual(journeeLue(jour([], { horaire: { ...HORAIRE, estBadge: false } })).presences, [{ debut: 480, fin: 960 }]);
  });

  it("donne l'absence et l'ancienneté à un compteur", () => {
    const compteur = (id: string, formule: string) => ({ id, version: 1, formule, remiseCumul: "MOIS" as const, departDroit: null });
    const [resultat] = calculerJours([compteur("a", "J = ABSENCE(00:00, 24:00)"), compteur("b", "J = ANCIENNETE_ANNEES")], [jour([540, 960])], "2026-11-16", new Map(), {
      codes: { evenements: [], droits: [] },
      embauche: "2024-11-17",
    });
    assert.deepEqual(resultat.valeurs.map(({ variation }) => variation), [{ ok: true, valeur: 60 }, { ok: true, valeur: 1 }]);
  });
});
