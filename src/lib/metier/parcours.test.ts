import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ecranPrecedent, suivreParcours } from "./parcours.ts";

const suivre = (...adresses: string[]) => adresses.reduce<string[]>((parcours, adresse) => suivreParcours(parcours, adresse), []);

describe("bouton Retour", () => {
  it("ramène au Planning avec ses choix, même après un changement de date dans le Détail jour", () => {
    const planning = "/consultation/planning/mensuel?employe=a&mois=2026-11";
    const parcours = suivre("/espace", planning, "/presence/detail-jour?employe=a&date=2026-11-18", "/presence/detail-jour?employe=a&date=2026-11-17");
    assert.equal(ecranPrecedent(parcours), planning);
  });

  it("ne boucle pas entre deux écrans", () => {
    const parcours = suivre("/espace?periode=30", "/consultation/planning/mensuel", "/presence/detail-jour", "/consultation/planning/mensuel");
    assert.equal(ecranPrecedent(parcours), "/espace?periode=30");
  });

  it("compte les vues du Planning comme un seul écran", () => {
    assert.equal(ecranPrecedent(suivre("/espace", "/consultation/planning/mensuel", "/consultation/planning/annuel")), "/espace");
  });

  it("n'a pas d'écran précédent pour un lien ouvert directement", () => {
    assert.equal(ecranPrecedent(suivre("/profil")), null);
  });
});
