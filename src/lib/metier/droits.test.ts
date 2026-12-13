import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aAccesAuModule, modulesAccessibles, nettoyerPages, PAGES_PROPOSEES, pagesAccessibles, pagesProposees, peutAcceder } from "./droits.ts";

describe("peutAcceder", () => {
  it("donne tout au super administrateur, même sans page accordée", () => {
    const superAdmin = { estSuperAdmin: true, pages: [] };
    assert.equal(peutAcceder(superAdmin, "sites"), true);
    assert.equal(peutAcceder(superAdmin, "detail_jour"), true);
  });

  it("limite un administrateur aux pages accordées, une par une", () => {
    const admin = { estSuperAdmin: false, pages: ["rotations"] };
    assert.equal(peutAcceder(admin, "rotations"), true);
    assert.equal(peutAcceder(admin, "groupes"), false);
    assert.equal(peutAcceder(admin, "personnes"), false);
  });
});

describe("aAccesAuModule", () => {
  it("ouvre un module dès qu'une de ses pages est accordée", () => {
    const admin = { estSuperAdmin: false, pages: ["compteurs"] };
    assert.equal(aAccesAuModule(admin, "presence"), true);
    assert.equal(aAccesAuModule(admin, "planning"), false);
    assert.deepEqual(modulesAccessibles(admin), ["presence"]);
  });

  it("ne donne rien à un administrateur sans page", () => {
    assert.deepEqual(modulesAccessibles({ estSuperAdmin: false, pages: [] }), []);
    assert.deepEqual(pagesAccessibles({ estSuperAdmin: false, pages: [] }), []);
  });
});

describe("nettoyerPages", () => {
  it("retire les pages inconnues et les doublons, dans l'ordre du menu", () => {
    assert.deepEqual(nettoyerPages(["detail_jour", "admin", "sites", "detail_jour", "personnel"]), ["sites", "detail_jour"]);
  });
});

describe("pages proposées dans le choix des droits", () => {
  it("propose la saisie et la consultation des événements, dans l'ordre du menu", () => {
    assert.deepEqual(pagesProposees("presence"), ["pointages_manuels", "evenements", "absences", "demandes_conges", "validation_niveau_1", "validation_niveau_2", "validation_niveau_3", "circuits_validation", "droits_conges", "compteurs", "detail_jour"]);
    assert.equal(pagesProposees("planning")[1], "consultation_evenements");
    assert.equal(PAGES_PROPOSEES.length, 27);
    assert.deepEqual(pagesProposees("etats"), ["etat_presences", "etat_evenements", "etat_conges", "etat_pointages", "rapport_presences"]);
  });
});
