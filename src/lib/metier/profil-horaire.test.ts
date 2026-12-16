import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PLAGES_JOURNEE_TYPE, PLAGES_NUIT_TYPE, dureeRepasMinutes, fenetreDesPlages, genererPlages, plageDuPointage, plagesDansFenetre, pointValide, theoriqueMinutes, verifierPlages } from "./profil-horaire.ts";

const h = (heures: number, minutes = 0) => heures * 60 + minutes;

describe("fenêtre de 24 h", () => {
  it("reconnaît une nuit (midi à midi) et coupe sa matinée libre", () => {
    assert.equal(verifierPlages(PLAGES_NUIT_TYPE), null);
    assert.equal(fenetreDesPlages(PLAGES_NUIT_TYPE), "nuit");
    assert.equal(fenetreDesPlages(PLAGES_JOURNEE_TYPE), "jour");
    assert.equal(fenetreDesPlages([{ debut: 0, fin: 1320, type: "neutralisee" }, { debut: 1320, fin: 1800, type: "fixe" }]), "nuit");
    assert.equal(fenetreDesPlages([{ debut: 0, fin: 2160, type: "fixe" }]), "jour");
    assert.deepEqual(plagesDansFenetre([{ debut: 0, fin: 1320, type: "neutralisee" }, { debut: 1320, fin: 1800, type: "fixe" }], "nuit")[0], { debut: 720, fin: 1320, type: "neutralisee" });
  });
});

describe("genererPlages", () => {
  const horaire = { debut: h(8), fin: h(17), repas: { debut: h(12), fin: h(13) }, marge: 60 };

  it("découpe une journée avec repas et marge", () => {
    const plages = genererPlages(horaire);
    assert.ok(plages);
    assert.equal(verifierPlages(plages), null);
    assert.equal(theoriqueMinutes(plages), h(8));
    assert.deepEqual(plages.map(({ type }) => type), ["interdite", "extremite", "fixe", "repas", "fixe", "extremite", "interdite"]);
  });

  it("une fin avant le début est une nuit", () => {
    const plages = genererPlages({ debut: h(22), fin: h(6), repas: { debut: h(2), fin: h(2, 30) }, marge: 30 });
    assert.ok(plages);
    assert.equal(verifierPlages(plages), null);
    assert.equal(fenetreDesPlages(plages), "nuit");
    assert.equal(theoriqueMinutes(plages), h(7, 30));
    assert.equal(plages.at(-1)?.fin, h(36));
  });

  it("accepte minuit, sans repas ni marge", () => {
    assert.deepEqual(genererPlages({ debut: h(16), fin: h(24), repas: null, marge: 0 })?.map(({ type }) => type), ["interdite", "fixe"]);
    assert.deepEqual(genererPlages({ debut: h(16), fin: 0, repas: null, marge: 0 }), genererPlages({ debut: h(16), fin: h(24), repas: null, marge: 0 }));
  });

  it("refuse une heure manquante, un repas hors de l'horaire ou un horaire impossible", () => {
    assert.equal(genererPlages({ ...horaire, debut: null }), null);
    assert.equal(genererPlages({ ...horaire, repas: { debut: h(7), fin: h(8) } }), null);
    assert.equal(genererPlages({ ...horaire, repas: { debut: h(12), fin: null } }), null);
    assert.equal(genererPlages({ ...horaire, fin: h(8) }), null);
    assert.equal(genererPlages({ ...horaire, fin: h(30) }), null);
    assert.equal(genererPlages({ debut: h(11), fin: h(10), repas: null, marge: 0 }), null);
  });
});

describe("verifierPlages", () => {
  it("accepte la journée type (bout à bout de 00:00 à 24:00)", () => {
    assert.equal(verifierPlages(PLAGES_JOURNEE_TYPE), null);
  });

  it("refuse un trou, une plage vide, une journée incomplète ou sans plage fixe", () => {
    assert.equal(verifierPlages([]), "vide");
    assert.equal(verifierPlages([{ debut: 0, fin: h(8), type: "interdite" }, { debut: h(9), fin: h(24), type: "fixe" }]), "trou");
    assert.equal(verifierPlages([{ debut: 0, fin: h(12), type: "fixe" }]), "trou");
    assert.equal(verifierPlages([{ debut: 0, fin: 0, type: "fixe" }, { debut: 0, fin: h(24), type: "fixe" }]), "duree_nulle");
    assert.equal(verifierPlages([{ debut: 0, fin: h(24), type: "variable" }]), "pas_de_fixe");
  });

  it("accepte un service de nuit qui finit le lendemain, jusqu'à 48:00", () => {
    const nuit = [
      { debut: 0, fin: h(21), type: "neutralisee" as const },
      { debut: h(21), fin: h(22), type: "variable" as const },
      { debut: h(22), fin: h(30), type: "fixe" as const },
      { debut: h(30), fin: h(36), type: "neutralisee" as const },
    ];
    assert.equal(verifierPlages(nuit), null);
    assert.equal(theoriqueMinutes(nuit), h(8));
    assert.equal(verifierPlages([{ debut: 0, fin: h(49), type: "fixe" }]), "trou");
  });
});

describe("theoriqueMinutes et dureeRepasMinutes", () => {
  it("donnent 8 h de théorique et 2 h de repas pour la journée type", () => {
    assert.equal(theoriqueMinutes(PLAGES_JOURNEE_TYPE), h(8));
    assert.equal(dureeRepasMinutes(PLAGES_JOURNEE_TYPE), h(2));
  });
});

describe("pointValide", () => {
  it("retient l'heure validée choisie pour une extrémité", () => {
    const plages = PLAGES_JOURNEE_TYPE.map((plage) => (plage.type === "extremite" && plage.debut === h(7) ? { ...plage, heureValidee: h(7, 45) } : plage));
    assert.equal(pointValide(plages, h(7, 10), "arrivee"), h(7, 45));
    // L'autre extrémité, sans heure validée, garde la borne de la plage fixe voisine.
    assert.equal(pointValide(plages, h(18, 30), "depart"), h(18));
  });

  it("reprend l'exemple du schéma : réel 7:30, 12:00, 13:30, 19:00 → validé 8, 12, 14, 18", () => {
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(7, 30), "arrivee"), h(8));
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(12), "depart"), h(12));
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(13, 30), "arrivee"), h(14));
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(19), "depart"), h(18));
  });

  it("garde l'heure réelle dans une plage fixe (retard ou départ anticipé)", () => {
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(8, 10), "arrivee"), h(8, 10));
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(17, 40), "depart"), h(17, 40));
  });

  it("garde l'heure réelle dans une plage variable, la borne prévue dans une extrémité (11/12/2026)", () => {
    const flexible = [
      { debut: 0, fin: h(7), type: "interdite" as const },
      { debut: h(7), fin: h(9), type: "variable" as const },
      { debut: h(9), fin: h(14), type: "fixe" as const },
      { debut: h(14), fin: h(16), type: "variable" as const },
      { debut: h(16), fin: h(24), type: "interdite" as const },
    ];
    assert.equal(pointValide(flexible, h(7, 15), "arrivee"), h(7, 15));
    assert.equal(pointValide(flexible, h(15, 30), "depart"), h(15, 30));
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(7, 15), "arrivee"), h(8));
  });

  it("refuse un pointage en plage interdite", () => {
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(6), "arrivee"), null);
    assert.equal(pointValide(PLAGES_JOURNEE_TYPE, h(20), "depart"), null);
  });
});

describe("plageDuPointage", () => {
  it("rattache un départ à la plage qu'il termine", () => {
    assert.equal(plageDuPointage(PLAGES_JOURNEE_TYPE, h(19), "depart")?.type, "extremite");
    assert.equal(plageDuPointage(PLAGES_JOURNEE_TYPE, h(19), "arrivee")?.type, "interdite");
  });
});
