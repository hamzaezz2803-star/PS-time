import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProfilHoraire } from "../../types/index.ts";
import { cleProfilJour, planningDuJour, type DonneesPlanning } from "./planning-jour.ts";
import { PLAGES_JOURNEE_TYPE } from "./profil-horaire.ts";

// Données fictives.
const LUNDI = "2026-11-16";
const MARDI = "2026-11-17";
const profil = (id: string, type: ProfilHoraire["type"] = "travail"): ProfilHoraire => ({
  id,
  code: id.toUpperCase().slice(0, 3),
  nom: id,
  type,
  estBadge: true,
  repasMinimumMinutes: null,
  repasMaximumMinutes: null,
  plages: PLAGES_JOURNEE_TYPE,
});
const employe = { id: "e1", groupeId: null };
const donnees = (poses: [string, string][], feries: [string, string][] = []): DonneesPlanning => ({
  affectations: [{ rotationId: "rot", groupeId: null, employeId: "e1", dateDebut: "2026-01-01", dateFin: null }],
  rotations: new Map([["rot", { id: "rot", nom: "Rotation", type: "cycle", nombreJours: 1, jours: { 0: "rotation" } }]]),
  profils: new Map([profil("rotation"), profil("soir"), profil("repos", "repos")].map((p) => [p.id, p])),
  feries: new Map(feries),
  profilsJours: new Map(poses.map(([jour, profilId]) => [cleProfilJour("e1", jour), { id: `pose-${jour}`, profilId }])),
});

describe("profil posé sur une journée depuis le Planning", () => {
  it("remplace la rotation ce jour-là seulement", () => {
    const planning = donnees([[LUNDI, "soir"]]);
    const lundi = planningDuJour(employe, LUNDI, planning);
    assert.equal(lundi.type === "travail" && lundi.profil.id, "soir");
    assert.equal(lundi.type === "travail" && lundi.profilJour, `pose-${LUNDI}`);
    const mardi = planningDuJour(employe, MARDI, planning);
    assert.equal(mardi.type === "travail" && mardi.profil.id, "rotation");
    assert.equal(mardi.type === "travail" && mardi.profilJour, undefined);
  });

  it("un profil Repos posé donne un jour de repos", () => {
    const lundi = planningDuJour(employe, LUNDI, donnees([[LUNDI, "repos"]]));
    assert.equal(lundi.type, "repos");
    assert.equal(lundi.type === "repos" && lundi.profilJour, `pose-${LUNDI}`);
  });

  it("l'emporte sur un jour férié (décision du 11/12/2026)", () => {
    assert.equal(planningDuJour(employe, LUNDI, donnees([], [[LUNDI, "Fête"]])).type, "repos");
    const pose = planningDuJour(employe, LUNDI, donnees([[LUNDI, "soir"]], [[LUNDI, "Fête"]]));
    assert.equal(pose.type === "travail" && pose.profil.id, "soir");
  });

  it("un profil introuvable (supprimé) est ignoré : la rotation s'applique", () => {
    const lundi = planningDuJour(employe, LUNDI, donnees([[LUNDI, "inconnu"]]));
    assert.equal(lundi.type === "travail" && lundi.profil.id, "rotation");
  });
});
