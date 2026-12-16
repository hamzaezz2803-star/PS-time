import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appliquerJustification, variablesDuJour } from "./compteurs/variables.ts";
import { effetDe, evenementRetenu } from "./evenements.ts";

const HORAIRE = { debutPrevu: 480, finPrevue: 1020, dureePrevue: 480, estBadge: true };
const MALADIE = { priorite: 50, neutralisePointage: false };
const AFFECTE = { priorite: 0, neutralisePointage: false, estJustification: true };

describe("evenementRetenu avec un événement affecté depuis le Planning", () => {
  it("l'emporte sur les pointages et sur un événement plus prioritaire", () => {
    assert.equal(evenementRetenu([MALADIE, AFFECTE], true), AFFECTE);
    assert.equal(evenementRetenu([MALADIE, AFFECTE], false), AFFECTE);
  });
  it("ne l'emporte pas sur un jour de repos", () => {
    assert.equal(evenementRetenu([AFFECTE], false, true), null);
  });
});

describe("effetDe", () => {
  it("prend l'effet du type, sinon celui qui découle de son type", () => {
    assert.equal(effetDe({ type: "presence", effet: "presence_distance" }), "presence_distance");
    assert.equal(effetDe({ type: "presence" }), "presence");
    assert.equal(effetDe({ type: "absence" }), "absence_justifiee");
  });
});

describe("appliquerJustification", () => {
  const valeurs = { DUREE_PREVUE_MIN: 480, DUREE_TRAVAILLEE_MIN: null, RETARD_MIN: 25, DEPART_ANTICIPE_MIN: null, AVANCE_MIN: null, DEPASSEMENT_MIN: null, PRESENT: 1 };
  it("ne change rien sans événement, ni pour une absence saisie ailleurs que dans le Planning", () => {
    assert.equal(appliquerJustification(valeurs, { type: "absence" }), valeurs);
    assert.equal(appliquerJustification(valeurs, null), valeurs);
  });
  it("présence : le théorique compte comme réalisé, d'où que vienne la saisie", () => {
    assert.equal(appliquerJustification(valeurs, { type: "presence" }).DUREE_VALIDEE_MIN, 480);
    const resultat = appliquerJustification(valeurs, { type: "presence", effet: "presence_distance", estJustification: true });
    assert.equal(resultat.DUREE_TRAVAILLEE_MIN, 480);
    assert.equal(resultat.RETARD_MIN, 0);
    assert.equal(resultat.DEPASSEMENT_MIN, 0);
    assert.equal(resultat.PRESENT, 1);
  });
  it("absence retenue malgré des pointages : le temps pointé devient des heures supplémentaires", () => {
    const venuPointer = { ...valeurs, NB_POINTAGES: 2, DUREE_TRAVAILLEE_MIN: 300, DEPASSEMENT_MIN: 0, AVANCE_MIN: 15 };
    const resultat = appliquerJustification(venuPointer, { type: "absence", effet: "absence_non_payee" });
    assert.equal(resultat.DEPASSEMENT_MIN, 300);
    assert.equal(resultat.RETARD_MIN, 0);
    assert.equal(resultat.AVANCE_MIN, 0);
    assert.equal(appliquerJustification({ ...venuPointer, DUREE_TRAVAILLEE_MIN: null }, { type: "absence" }).DEPASSEMENT_MIN, null);
  });
  it("absence : ni retard ni présence comptée", () => {
    const resultat = appliquerJustification(valeurs, { type: "absence", effet: "absence_non_payee", estJustification: true });
    assert.equal(resultat.RETARD_MIN, 0);
    assert.equal(resultat.PRESENT, 0);
  });
});

describe("variablesDuJour (compteurs, cumuls du mois)", () => {
  const mission = { code: "MIS", type: "presence" as const, effet: "presence_distance" as const, priorite: 30, neutralisePointage: false, debut: "2026-11-17", fin: "2026-11-17", debutMinutes: null, finMinutes: null };
  it("une journée incomplète justifiée par une mission compte le théorique comme réalisé", () => {
    const sansJustification = variablesDuJour({ jour: "2026-11-17", horaire: HORAIRE, pointages: [505], evenements: [mission] });
    assert.equal(sansJustification.DUREE_TRAVAILLEE_MIN, null);
    assert.equal(sansJustification.RETARD_MIN, 25);
    const justifiee = variablesDuJour({ jour: "2026-11-17", horaire: HORAIRE, pointages: [505], evenements: [{ ...mission, estJustification: true }] });
    assert.equal(justifiee.DUREE_TRAVAILLEE_MIN, 480);
    assert.equal(justifiee.RETARD_MIN, 0);
    assert.equal(justifiee.JOURS_MIS, undefined);
  });
  it("JOURS_NON_PAYES vaut 1 pour une absence non payée retenue", () => {
    const sansSolde = { ...mission, code: "CSS", type: "absence" as const, effet: "absence_non_payee" as const, estJustification: true };
    assert.equal(variablesDuJour({ jour: "2026-11-17", horaire: HORAIRE, pointages: [], evenements: [sansSolde] }).JOURS_NON_PAYES, 1);
    assert.equal(variablesDuJour({ jour: "2026-11-17", horaire: HORAIRE, pointages: [], evenements: [] }).JOURS_NON_PAYES, 0);
  });
});
