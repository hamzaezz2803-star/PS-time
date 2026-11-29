import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { feriesNationaux } from "./jours-feries.ts";

describe("feriesNationaux", () => {
  it("donne les onze fêtes nationales de 2026, dans l'ordre", () => {
    const feries = feriesNationaux(2026);
    assert.equal(feries.length, 11);
    assert.deepEqual(feries[0], { jour: "2026-01-01", nom: "Nouvel An" });
    assert.deepEqual(feries.at(-1), { jour: "2026-11-18", nom: "Fête de l'Indépendance" });
    assert.ok(feries.some((ferie) => ferie.jour === "2026-10-31"));
  });
  it("n'ajoute une fête qu'à partir de l'année où elle a été créée", () => {
    assert.ok(!feriesNationaux(2023).some((ferie) => ferie.jour === "2023-01-14"));
    assert.ok(feriesNationaux(2024).some((ferie) => ferie.jour === "2024-01-14"));
    assert.ok(!feriesNationaux(2025).some((ferie) => ferie.jour === "2025-10-31"));
  });
});
