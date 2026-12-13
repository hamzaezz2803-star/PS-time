import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bornesDeLaVue, bornesDuMois, codeDuJour, estEnPointille, estWeekEnd, jourDePlanning, lundiDe, moisVoisin, numeroSemaine, semaineDu, semainesDuMois, totaliser } from "./planning-consultation.ts";
import type { EvenementPeriode } from "./resume-jour.ts";

const AUJOURDHUI = "2026-11-25";
const HORAIRE = { debutPrevu: 480, finPrevue: 1020, dureePrevue: 480, estBadge: true };
const PROFIL = { code: "J8", nom: "Journée", estDynamique: false };
const journee = (jour: string, pointages: number[], horaire: typeof HORAIRE | null = HORAIRE) => ({ jour, horaire, pointages, profil: horaire ? PROFIL : null });
const CONGE: EvenementPeriode = { code: "CA", nom: "Congé annuel", type: "absence", priorite: 10, neutralisePointage: false, debut: "2026-11-16", fin: "2026-11-16" };
const FORMATION = { code: "FOR", nom: "Formation", type: "presence" as const, effet: "presence" as const, justification: null };

describe("événement saisi pour corriger une journée", () => {
  const FORMATION_DU_JOUR: EvenementPeriode = { code: "FOR", nom: "Formation", type: "presence", effet: "presence", priorite: 30, neutralisePointage: false, debut: AUJOURDHUI, fin: AUJOURDHUI };

  it("se voit dans le Planning même si l'employé a pointé, en pointillé car non décompté", () => {
    const jour = jourDePlanning(journee(AUJOURDHUI, [500]), [FORMATION_DU_JOUR], new Map(), AUJOURDHUI);
    assert.deepEqual([codeDuJour(jour), jour.teinte, estEnPointille(jour), jour.evenement, jour.anomalies], ["FOR", "turquoise", true, null, []]);
    assert.equal(totaliser([jour]).joursAvecEvenement, 1);
  });
  it("se voit sans pointage, sans pointillé", () => {
    const jour = jourDePlanning(journee(AUJOURDHUI, []), [FORMATION_DU_JOUR], new Map(), AUJOURDHUI);
    assert.deepEqual([codeDuJour(jour), estEnPointille(jour)], ["FOR", false]);
  });
  it("se voit en heures ou en demi-journée", () => {
    const jour = jourDePlanning(journee(AUJOURDHUI, [500]), [], new Map([[AUJOURDHUI, FORMATION]]), AUJOURDHUI);
    assert.deepEqual([codeDuJour(jour), jour.teinte, estEnPointille(jour)], ["FOR", "turquoise", true]);
  });
  it("laisse un jour de repos en repos", () => {
    assert.equal(codeDuJour(jourDePlanning(journee(AUJOURDHUI, [], null), [FORMATION_DU_JOUR], new Map(), AUJOURDHUI)), null);
  });
});

describe("jourDePlanning", () => {
  it("garde le profil, le théorique et le temps travaillé", () => {
    const jour = jourDePlanning(journee("2026-11-18", [480, 1020]), [], new Map(), AUJOURDHUI);
    assert.equal(jour.profilCode, "J8");
    assert.equal(jour.theoriqueMinutes, 480);
    assert.equal(jour.travailleMinutes, 540);
    assert.deepEqual(jour.anomalies, []);
    assert.equal(codeDuJour(jour), "J8");
  });
  it("signale une absence non justifiée, un retard et une sortie manquante", () => {
    assert.deepEqual(jourDePlanning(journee("2026-11-17", []), [], new Map(), AUJOURDHUI).anomalies, ["absence"]);
    assert.deepEqual(jourDePlanning(journee("2026-11-19", [500]), [], new Map(), AUJOURDHUI).anomalies, ["retard", "sortie_manquante"]);
  });
  it("une journée en anomalie justifiée depuis le Planning : plus d'étoile, effet affiché, théorique compté comme réalisé", () => {
    const MISSION: EvenementPeriode = { code: "MIS", nom: "Mission", type: "presence", effet: "presence_distance", priorite: 30, neutralisePointage: false, debut: "2026-11-17", fin: "2026-11-17" };
    const enAnomalie = jourDePlanning(journee("2026-11-17", [480]), [], new Map(), AUJOURDHUI);
    assert.deepEqual(enAnomalie.anomalies, ["sortie_manquante"]);
    const justifiee = jourDePlanning(journee("2026-11-17", [480]), [{ ...MISSION, estJustification: true, saisieId: "j1" }], new Map(), AUJOURDHUI);
    assert.deepEqual(justifiee.anomalies, []);
    assert.deepEqual(justifiee.evenement, { code: "MIS", nom: "Mission", type: "presence", effet: "presence_distance", justification: "j1" });
    assert.equal(justifiee.travailleMinutes, 480);
    assert.equal(totaliser([justifiee]).travailleMinutes, 480);
    // La même mission saisie dans Saisie des événements ne passe pas devant le pointage (non validée),
    // mais elle explique la journée : plus d'anomalie, ni retard ni sortie (demande du 11/12/2026).
    const saisieOrdinaire = jourDePlanning(journee("2026-11-17", [500]), [MISSION], new Map(), AUJOURDHUI);
    assert.equal(saisieOrdinaire.evenement, null);
    assert.deepEqual(saisieOrdinaire.anomalies, []);
  });
  it("une absence justifiée depuis le Planning efface l'étoile d'absence et ne compte rien de réalisé", () => {
    const conge = jourDePlanning(journee("2026-11-17", []), [{ ...CONGE, debut: "2026-11-17", fin: "2026-11-17", estJustification: true, saisieId: "j2" }], new Map(), AUJOURDHUI);
    assert.deepEqual(conge.anomalies, []);
    assert.equal(conge.evenement?.effet, "absence_justifiee");
    assert.equal(conge.travailleMinutes, null);
  });
  it("ne signale rien hors de la période d'emploi", () => {
    const avant = jourDePlanning(journee("2026-11-17", []), [], new Map(), AUJOURDHUI, { debutEmploi: "2026-11-20", finEmploi: null });
    assert.deepEqual(avant.anomalies, []);
  });
  it("ne signale rien pour un événement, un repos, aujourd'hui sans pointage ou un jour futur", () => {
    const conge = jourDePlanning(journee("2026-11-16", []), [CONGE], new Map(), AUJOURDHUI);
    assert.deepEqual(conge.anomalies, []);
    assert.equal(codeDuJour(conge), "CA");
    assert.deepEqual(jourDePlanning(journee("2026-11-22", [], null), [], new Map(), AUJOURDHUI).anomalies, []);
    assert.deepEqual(jourDePlanning(journee(AUJOURDHUI, []), [], new Map(), AUJOURDHUI).anomalies, []);
    const futur = jourDePlanning(journee("2026-11-30", []), [], new Map([["2026-11-30", FORMATION]]), AUJOURDHUI);
    assert.equal(futur.estFutur, true);
    assert.equal(futur.aEvenementEnHeures, true);
  });
});

describe("calendrier", () => {
  it("numérote les semaines selon ISO 8601", () => {
    assert.equal(numeroSemaine("2026-11-25"), 48);
    assert.equal(numeroSemaine("2026-01-01"), 1);
    assert.equal(numeroSemaine("2027-01-01"), 53);
  });
  it("découpe un mois en semaines du lundi au dimanche", () => {
    const semaines = semainesDuMois("2026-11");
    assert.equal(semaines.length, 6);
    assert.deepEqual(semaines[0].jours, [null, null, null, null, null, null, "2026-11-01"]);
    assert.equal(semaines[5].jours[0], "2026-11-30");
    assert.equal(semaines[5].jours[1], null);
  });
  it("donne les bornes et les mois voisins", () => {
    assert.deepEqual(bornesDuMois("2028-02"), { debut: "2028-02-01", fin: "2028-02-29" });
    assert.equal(moisVoisin("2026-01", -1), "2025-12");
    assert.equal(moisVoisin("2026-12", 1), "2027-01");
  });
  it("donne la semaine d'un jour et les bornes de chaque vue", () => {
    assert.equal(lundiDe("2026-12-01"), "2026-11-30");
    assert.equal(lundiDe("2026-11-30"), "2026-11-30");
    assert.equal(lundiDe("2026-12-06"), "2026-11-30");
    assert.deepEqual(semaineDu("2026-12-28").jours, ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    const selection = { semaine: "2026-11-30", mois: "2026-02", annee: 2026 };
    assert.deepEqual(bornesDeLaVue({ ...selection, vue: "hebdomadaire" }), { debut: "2026-11-30", fin: "2026-12-06" });
    assert.deepEqual(bornesDeLaVue({ ...selection, vue: "mensuel" }), { debut: "2026-02-01", fin: "2026-02-28" });
    assert.deepEqual(bornesDeLaVue({ ...selection, vue: "annuel" }), { debut: "2026-01-01", fin: "2026-12-31" });
  });
  it("reconnaît le week-end", () => {
    assert.equal(estWeekEnd("2026-11-28"), true);
    assert.equal(estWeekEnd("2026-11-27"), false);
  });
});

describe("totaliser", () => {
  it("additionne les seules valeurs connues", () => {
    const jours = [
      jourDePlanning(journee("2026-11-17", []), [], new Map(), AUJOURDHUI),
      jourDePlanning(journee("2026-11-18", [480, 1020]), [], new Map(), AUJOURDHUI),
      jourDePlanning(journee("2026-11-22", [], null), [], new Map(), AUJOURDHUI),
    ];
    assert.deepEqual(totaliser(jours), { joursPlanifies: 2, theoriqueMinutes: 960, travailleMinutes: 540, absences: 1, retards: 0, joursAvecEvenement: 0 });
  });
});
