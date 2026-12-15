import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PLAGES_JOURNEE_TYPE, PLAGES_NUIT_TYPE } from "../profil-horaire.ts";
import type { EtatPointageEvalue } from "../statut-pointage.ts";
import { dureeNette, passagesAlternes, presenceEntre, presencesReelles, presencesValidees, type Passage } from "./temps.ts";
import { variablesDuJour, type HorairePrevu, type JourService } from "./variables.ts";
import type { EvenementCompteur } from "./variables-evenements.ts";

const h = (heures: number, minutes = 0) => heures * 60 + minutes;
const J8: HorairePrevu = { debutPrevu: h(8), finPrevue: h(18), dureePrevue: 480, estBadge: true, plages: PLAGES_JOURNEE_TYPE, repasMinimum: 45 };
const journee = (pointages: number[], autres: Partial<JourService> = {}): JourService => ({ jour: "2026-12-07", horaire: J8, pointages, evenements: [], ...autres });
const passage = (minutes: number, etat: EtatPointageEvalue): Passage => ({ minutes, etat });
const avecEtats = (passages: Passage[], autres: Partial<JourService> = {}) => journee(passages.map((p) => p.minutes), { passages, ...autres });
const temps = (jour: JourService) => {
  const { DUREE_TRAVAILLEE_MIN, DUREE_VALIDEE_MIN, DEBIT_CREDIT_MIN } = variablesDuJour(jour);
  return [DUREE_TRAVAILLEE_MIN, DUREE_VALIDEE_MIN, DEBIT_CREDIT_MIN];
};

describe("temps badgé et temps validé", () => {
  // Bug : 10 h badgées et 2 h de crédit pour une journée de 8 h (la pause était comptée).
  it("retire la pause pointée", () => assert.deepEqual(temps(journee([h(8), h(12), h(14), h(18)])), [480, 480, 0]));

  it("valide aux heures prévues (exemple du responsable : 07:30, 12:00, 13:30, 19:00)", () => {
    assert.deepEqual(temps(journee([h(7, 30), h(12), h(13, 30), h(19)])), [600, 480, 0]);
  });

  it("compte au débit un retard et un départ anticipé", () => assert.deepEqual(temps(journee([h(8, 20), h(12), h(14), h(17, 50)])), [450, 450, -30]));

  it("retire d'office une pause non pointée, et complète une pause trop courte", () => {
    assert.deepEqual(temps(journee([h(8), h(18)]))[0], 600 - 45);
    assert.deepEqual(temps(journee([h(8), h(12, 30), h(13), h(18)]))[0], 570 - 15);
    // Sans minimum dans le profil : toute la plage repas.
    assert.deepEqual(temps(journee([h(8), h(18)], { horaire: { ...J8, repasMinimum: null } })), [480, 480, 0]);
  });

  it("ne retire rien à qui part avant la pause", () => assert.deepEqual(temps(journee([h(8), h(12)])), [240, 240, -240]));

  it("laisse la journée inconnue s'il manque un pointage", () => {
    assert.deepEqual(temps(journee([h(8), h(12), h(14)])), [null, null, null]);
    assert.deepEqual(temps(avecEtats([passage(h(8), "entree"), passage(h(12), "debut_pause"), passage(h(18), "sortie")])), [null, null, null]);
  });

  it("réunit présence, mission et heures sup. pointées", () => {
    const passages = [passage(h(8), "entree"), passage(h(10), "debut_mission"), passage(h(11), "fin_mission"), passage(h(12), "sortie"), passage(h(19), "debut_heures_sup"), passage(h(21), "fin_heures_sup")];
    assert.deepEqual(presencesReelles(passages), [{ debut: h(8), fin: h(12) }, { debut: h(19), fin: h(21) }]);
    assert.deepEqual(presencesValidees(passages, PLAGES_JOURNEE_TYPE), [{ debut: h(8), fin: h(12) }]);
  });

  it("ramène une heure en plage interdite à la plage fixe voisine", () => {
    assert.equal(dureeNette(presencesValidees(passagesAlternes([h(6), h(12), h(14), h(20)]), PLAGES_JOURNEE_TYPE), PLAGES_JOURNEE_TYPE, 45), 480);
  });

  it("suit un service de nuit jusqu'au lendemain", () => {
    const passages = passagesAlternes([h(21, 50), h(30, 10)]);
    assert.equal(dureeNette(presencesReelles(passages), PLAGES_NUIT_TYPE, null), 500);
    assert.equal(dureeNette(presencesValidees(passages, PLAGES_NUIT_TYPE), PLAGES_NUIT_TYPE, null), 480);
  });

  it("mesure la présence entre deux heures", () => assert.equal(presenceEntre([{ debut: h(8), fin: h(12) }, { debut: h(14), fin: h(18) }], h(11), h(15)), 120));
});

describe("débit / crédit par type de journée", () => {
  const evenement = (type: "absence" | "presence", autres: Partial<EvenementCompteur> = {}): EvenementCompteur => ({
    code: "X", type, priorite: 10, neutralisePointage: false, debut: "2026-12-07", fin: "2026-12-07", debutMinutes: null, finMinutes: null, ...autres,
  });
  const debit = (jour: JourService) => variablesDuJour(jour).DEBIT_CREDIT_MIN;

  it("retire le prévu d'une absence non justifiée, mais pas avant la fin de la journée", () => {
    assert.equal(debit(journee([])), -480);
    assert.equal(debit(journee([], { estHorsDecompte: true })), null);
  });

  it("formation ou absence justifiée : 0 ; absence non payée : moins le prévu", () => {
    assert.equal(debit(journee([], { evenements: [evenement("presence")] })), 0);
    assert.equal(debit(journee([], { evenements: [evenement("absence")] })), 0);
    assert.equal(debit(journee([], { evenements: [evenement("absence", { effet: "absence_non_payee" })] })), -480);
  });

  it("une formation saisie dans le Détail jour donne les heures prévues", () => {
    assert.deepEqual(temps(journee([], { evenements: [evenement("presence")] })), [480, 480, 0]);
  });

  it("une demi-journée justifiée comble le manque sans créer de crédit", () => {
    const demi = evenement("absence", { debutMinutes: h(8), finMinutes: h(12), estDemiJournee: true });
    assert.equal(debit(journee([h(14), h(18)], { evenements: [demi] })), 0);
    assert.equal(debit(journee([h(8), h(12), h(14), h(18)], { evenements: [demi] })), 0);
    assert.equal(debit(journee([], { evenements: [demi] })), -240);
  });

  it("un repos travaillé est un crédit, un repos vaut 0", () => {
    assert.equal(debit(journee([h(8), h(12)], { horaire: null })), 240);
    assert.equal(debit(journee([], { horaire: null })), 0);
  });

  it("ne présume pas un profil non badgé présent un jour de congé", () => {
    const valeurs = variablesDuJour(journee([], { horaire: { ...J8, estBadge: false }, evenements: [evenement("absence")] }));
    assert.deepEqual([valeurs.PRESENT, valeurs.DUREE_TRAVAILLEE_MIN, valeurs.DEBIT_CREDIT_MIN], [0, null, 0]);
  });
});
