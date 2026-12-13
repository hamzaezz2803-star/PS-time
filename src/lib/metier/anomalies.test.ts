import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compterAnomalies, lignesAnomalies, regrouperParEmploye, type EmployeAnomalies } from "./anomalies.ts";

const AUJOURDHUI = "2026-11-25";
const HORAIRE = { debutPrevu: 480, finPrevue: 1020, dureePrevue: 480, estBadge: true };
const PROFIL = { code: "J8", nom: "Journée", estDynamique: false };
const journee = (jour: string, pointages: number[]) => ({ jour, horaire: HORAIRE, pointages, profil: PROFIL });

const employe = (nomComplet: string, jours: ReturnType<typeof journee>[], autres: Partial<EmployeAnomalies> = {}): EmployeAnomalies => ({
  id: nomComplet,
  nomComplet,
  matricule: "T001",
  departement: "Production",
  debutEmploi: null,
  finEmploi: null,
  jours,
  ...autres,
});

describe("lignesAnomalies", () => {
  it("relève l'absence, le retard et la sortie manquante, du plus récent au plus ancien", () => {
    const lignes = lignesAnomalies(
      [employe("Karim Benali", [journee("2026-11-23", []), journee("2026-11-24", [500]), journee("2026-11-20", [480, 1020])])],
      AUJOURDHUI,
    );
    assert.deepEqual(
      lignes.map((ligne) => [ligne.jour, ligne.anomalie, ligne.retardMinutes]),
      [
        ["2026-11-24", "sortie_manquante", null],
        ["2026-11-24", "retard", 20],
        ["2026-11-23", "absence", null],
      ],
    );
  });

  it("ne signale rien pour une absence justifiée par un événement", () => {
    const conge = { code: "CA", nom: "Congé", type: "absence" as const, priorite: 10, neutralisePointage: false, debut: "2026-11-23", fin: "2026-11-23" };
    assert.deepEqual(lignesAnomalies([employe("Salma Idrissi", [journee("2026-11-23", [])], { evenements: [conge] })], AUJOURDHUI), []);
  });

  it("ignore les jours hors de la période d'emploi", () => {
    assert.deepEqual(lignesAnomalies([employe("Nadia Alaoui", [journee("2026-11-23", [])], { debutEmploi: "2026-11-24" })], AUJOURDHUI), []);
  });

  it("ne signale ni retard ni sortie manquante quand un événement saisi couvre la journée", () => {
    const formation = { code: "FOR", nom: "Formation", type: "presence" as const, priorite: 10, neutralisePointage: false, debut: "2026-11-24", fin: "2026-11-24" };
    assert.deepEqual(lignesAnomalies([employe("Karim Benali", [journee("2026-11-24", [500])], { evenements: [formation] })], AUJOURDHUI), []);
  });

  it("ne signale rien un jour touché par un événement en heures ou en demi-journée", () => {
    const jours = [journee("2026-11-23", []), journee("2026-11-24", [500])];
    const lignes = lignesAnomalies([employe("Karim Benali", jours, { joursPartiels: new Map([["2026-11-23", { code: "FOR", nom: "Formation", type: "presence" as const, effet: "presence" as const, justification: null }]]) })], AUJOURDHUI);
    assert.deepEqual([...new Set(lignes.map((ligne) => ligne.jour))], ["2026-11-24"]);
  });

  it("regroupe par employé, l'anomalie la plus récente d'abord", () => {
    const lignes = lignesAnomalies(
      [employe("Adil Naciri", [journee("2026-11-20", []), journee("2026-11-23", [])]), { ...employe("Salma Idrissi", [journee("2026-11-24", [])]), id: "salma" }],
      AUJOURDHUI,
    );
    assert.deepEqual(
      regrouperParEmploye(lignes).map((groupe) => [groupe.nomComplet, groupe.lignes.map((ligne) => ligne.jour)]),
      [
        ["Salma Idrissi", ["2026-11-24"]],
        ["Adil Naciri", ["2026-11-23", "2026-11-20"]],
      ],
    );
  });

  it("compte chaque sorte d'anomalie", () => {
    const lignes = lignesAnomalies([employe("Karim Benali", [journee("2026-11-23", []), journee("2026-11-24", [500])])], AUJOURDHUI);
    assert.deepEqual(compterAnomalies(lignes), { absence: 1, retard: 1, sortie_manquante: 1 });
  });
});
