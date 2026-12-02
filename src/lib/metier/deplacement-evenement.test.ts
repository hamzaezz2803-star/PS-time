import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ecartEnJours, periodeDeplacee } from "./deplacement-evenement.ts";

const CONGE = { debut: "2026-12-07", fin: "2026-12-11" };

describe("periodeDeplacee", () => {
  it("décale toute la saisie du même nombre de jours, quel que soit le jour pris", () => {
    assert.deepEqual(periodeDeplacee(CONGE, "2026-12-07", "2026-12-14"), { debut: "2026-12-14", fin: "2026-12-18" });
    assert.deepEqual(periodeDeplacee(CONGE, "2026-12-09", "2026-12-08"), { debut: "2026-12-06", fin: "2026-12-10" });
  });

  it("passe d'un mois et d'une année à l'autre", () => {
    assert.deepEqual(periodeDeplacee(CONGE, "2026-12-11", "2027-01-02"), { debut: "2026-12-29", fin: "2027-01-02" });
    assert.deepEqual(periodeDeplacee({ debut: "2028-02-28", fin: "2028-02-28" }, "2028-02-28", "2028-02-29"), { debut: "2028-02-29", fin: "2028-02-29" });
  });

  it("refuse un jour pris hors de la saisie, un dépôt sur place et un décalage trop grand", () => {
    assert.equal(periodeDeplacee(CONGE, "2026-12-12", "2026-12-20"), null);
    assert.equal(periodeDeplacee(CONGE, "2026-12-08", "2026-12-08"), null);
    assert.equal(periodeDeplacee(CONGE, "2026-12-07", "2028-12-07"), null);
  });
});

describe("ecartEnJours", () => {
  it("compte les jours civils, changements d'heure compris", () => {
    assert.equal(ecartEnJours("2026-03-28", "2026-03-30"), 2);
    assert.equal(ecartEnJours("2026-12-31", "2026-12-01"), -30);
  });
});
