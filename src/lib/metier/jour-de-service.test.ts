import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProfilHoraire, Rotation } from "../../types/index.ts";
import { finDuService, jourDeService, planningDuJour, type DonneesPlanning } from "./planning-jour.ts";
import { PLAGES_JOURNEE_TYPE } from "./profil-horaire.ts";
import { statutPointage } from "./statut-pointage.ts";

const h = (heures: number) => heures * 60;
const NUIT: ProfilHoraire = {
  id: "nuit", code: "N", nom: "Nuit 22-06", type: "travail", estBadge: true, repasMinimumMinutes: null, repasMaximumMinutes: null,
  plages: [
    { debut: 0, fin: h(21), type: "neutralisee" },
    { debut: h(21), fin: h(22), type: "variable" },
    { debut: h(22), fin: h(30), type: "fixe" },
    { debut: h(30), fin: h(36), type: "neutralisee" },
  ],
};
const JOUR: ProfilHoraire = { ...NUIT, id: "jour", code: "J", nom: "Journée", plages: PLAGES_JOURNEE_TYPE };
// Cycle de 2 jours depuis le lundi 16/11/2026 : nuit, puis journée.
const ROTATION: Rotation = { id: "r", nom: "Nuit puis jour", type: "cycle", nombreJours: 2, jours: { 0: "nuit", 1: "jour" } };
const DONNEES: DonneesPlanning = {
  affectations: [{ rotationId: "r", groupeId: null, employeId: "e", dateDebut: "2026-11-16", dateFin: null }],
  rotations: new Map([["r", ROTATION]]),
  profils: new Map([["nuit", NUIT], ["jour", JOUR]]),
};
const EMPLOYE = { id: "e", groupeId: null };

describe("jourDeService", () => {
  it("rattache au service de nuit de la veille un pointage fait avant sa fin, minute comptée après 24:00", () => {
    assert.equal(finDuService(planningDuJour(EMPLOYE, "2026-11-16", DONNEES)), h(36));
    assert.deepEqual(jourDeService(EMPLOYE, { jour: "2026-11-17", minutes: h(6) }, DONNEES), { jour: "2026-11-16", minutes: h(30) });
    assert.deepEqual(jourDeService(EMPLOYE, { jour: "2026-11-17", minutes: h(11) + 59 }, DONNEES), { jour: "2026-11-16", minutes: h(35) + 59 });
  });
  it("garde le jour du calendrier après la fin du service de nuit, ou après un jour normal", () => {
    assert.deepEqual(jourDeService(EMPLOYE, { jour: "2026-11-17", minutes: h(12) }, DONNEES), { jour: "2026-11-17", minutes: h(12) });
    // La veille du 18 est une journée (jusqu'à 24:00) : un pointage à 02:00 reste le 18.
    assert.deepEqual(jourDeService(EMPLOYE, { jour: "2026-11-18", minutes: h(2) }, DONNEES), { jour: "2026-11-18", minutes: h(2) });
    assert.deepEqual(jourDeService(EMPLOYE, { jour: "2026-11-16", minutes: h(23) }, DONNEES), { jour: "2026-11-16", minutes: h(23) });
  });
});

describe("statutPointage d'un service de nuit", () => {
  it("compte la sortie de 06:00 le lendemain comme la fin du service, sans départ anticipé", () => {
    const sortie = statutPointage({ horodatage: new Date("2026-11-17T06:00:00Z"), etat: "sortie" }, EMPLOYE, DONNEES, "UTC");
    assert.equal(sortie.code, "a_l_heure");
    const tot = statutPointage({ horodatage: new Date("2026-11-17T05:30:00Z"), etat: "sortie" }, EMPLOYE, DONNEES, "UTC");
    assert.deepEqual([tot.code, tot.minutes], ["depart_anticipe", 30]);
    const retard = statutPointage({ horodatage: new Date("2026-11-16T22:10:00Z"), etat: "entree" }, EMPLOYE, DONNEES, "UTC");
    assert.deepEqual([retard.code, retard.minutes], ["retard", 10]);
  });
});
