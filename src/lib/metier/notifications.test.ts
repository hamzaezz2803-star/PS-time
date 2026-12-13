import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MODULE_DE_L_OBJET, OBJETS_PERSONNELS, estObjetNotification, objetsNotifications, nouveauxPointages } from "./notifications.ts";

describe("objetsNotifications", () => {
  it("donne tout au super administrateur, administration comprise, sauf ce qui est personnel", () => {
    const objets = objetsNotifications({ estSuperAdmin: true, pages: [] });
    assert.equal(objets.length, Object.keys(MODULE_DE_L_OBJET).length - OBJETS_PERSONNELS.length);
    assert.ok(!OBJETS_PERSONNELS.some((objet) => objets.includes(objet)));
    assert.ok(objets.includes("utilisateur"));
  });

  it("limite un administrateur aux objets de ses pages, sans l'administration", () => {
    assert.deepEqual(objetsNotifications({ estSuperAdmin: false, pages: ["pointages_manuels"] }), ["pointage"]);
    assert.deepEqual(objetsNotifications({ estSuperAdmin: false, pages: ["horaire_dynamique"] }), ["regle_horaire", "horaire_dynamique"]);
    // Pointages faits à distance ou sur badgeuse par les employés : vus avec la page Détail jour, où ils s'affichent.
    assert.deepEqual(objetsNotifications({ estSuperAdmin: false, pages: ["detail_jour"] }), ["pointage_distance", "pointage_badgeuse"]);
  });
});

describe("MODULE_DE_L_OBJET", () => {
  it("range chaque objet dans son module", () => {
    assert.equal(MODULE_DE_L_OBJET.employe, "personnel");
    assert.equal(MODULE_DE_L_OBJET.rotation, "planning");
    assert.equal(MODULE_DE_L_OBJET.pointage, "presence");
    assert.equal(MODULE_DE_L_OBJET.utilisateur, "administration");
  });

  it("reconnaît un objet connu", () => {
    assert.equal(estObjetNotification("site"), true);
    assert.equal(estObjetNotification("inconnu"), false);
  });
});

describe("nouveauxPointages", () => {
  const n = (id: string, objet: "pointage_badgeuse" | "pointage_distance" | "site") => ({ id, objet });
  const liste = [n("3", "pointage_badgeuse"), n("2", "site"), n("1", "pointage_distance")];

  it("ne montre rien à la première lecture", () => {
    assert.deepEqual(nouveauxPointages(liste, null), []);
  });

  it("montre seulement les pointages arrivés depuis", () => {
    assert.deepEqual(nouveauxPointages(liste, new Set(["1"])), [liste[0]]);
    assert.deepEqual(nouveauxPointages(liste, new Set()), [liste[0], liste[2]]);
    assert.deepEqual(nouveauxPointages(liste, new Set(["1", "2", "3"])), []);
  });
});
