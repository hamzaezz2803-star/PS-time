import { test } from "node:test";
import assert from "node:assert/strict";
import { estEnLigne } from "./en-ligne.ts";

const maintenant = new Date("2026-12-11T10:00:00Z");
const ilYa = (minutes: number) => new Date(maintenant.getTime() - minutes * 60_000);

test("en ligne : activité de moins de 5 minutes", () => {
  assert.equal(estEnLigne(ilYa(0), maintenant), true);
  assert.equal(estEnLigne(ilYa(4.9), maintenant), true);
});

test("hors ligne : activité de 5 minutes ou plus, ou aucune", () => {
  assert.equal(estEnLigne(ilYa(5), maintenant), false);
  assert.equal(estEnLigne(ilYa(60), maintenant), false);
  assert.equal(estEnLigne(null, maintenant), false);
});

test("hors ligne : date dans le futur (horloge décalée)", () => {
  assert.equal(estEnLigne(ilYa(-1), maintenant), false);
});
