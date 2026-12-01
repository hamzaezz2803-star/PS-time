import assert from "node:assert/strict";
import { test } from "node:test";
import { identifiantsDeTables, rapprocherNumeros, statutDoigt } from "./identifiants.ts";

test("un badge est présent si la carte a un numéro, jamais gardé ; un doigt s'il est valable", () => {
  const personnes = [{ pin: "1", cardno: "" }, { pin: "1007", cardno: "1234567" }, { pin: "1008", cardno: "0" }];
  const empreintes = [{ pin: "1001", fingerid: "5", valid: "1" }, { pin: "1002", fingerid: "3", valid: "0" }, { pin: "1003", fingerid: "12", valid: "1" }];
  assert.deepEqual(identifiantsDeTables(personnes, empreintes), [
    { numero: "1007", element: "badge" },
    { numero: "1001", element: "5" },
  ]);
});

test("employé d'un numéro : badge exact, sinon ses chiffres s'ils sont uniques", () => {
  const employe = rapprocherNumeros([
    { id: "a", numeroBadge: "B1001" },
    { id: "b", numeroBadge: "1" },
    { id: "c", numeroBadge: "X7" },
    { id: "d", numeroBadge: "Y7" },
  ]);
  assert.deepEqual([employe("1001"), employe("1"), employe("7"), employe("99")], ["a", "b", null, null]);
});

test("état d'un doigt", () => {
  assert.equal(statutDoigt(true, true, "echec"), "reussi");
  assert.equal(statutDoigt(false, true, "reussi"), "absent");
  assert.equal(statutDoigt(false, true, "sur_badgeuse"), "sur_badgeuse");
  assert.equal(statutDoigt(false, true, undefined), "absent");
  assert.equal(statutDoigt(false, false, undefined), null);
});
