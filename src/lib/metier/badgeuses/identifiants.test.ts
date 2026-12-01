import assert from "node:assert/strict";
import { test } from "node:test";
import { lireRetours, lireRetoursEnrolement } from "./envoi-employes.ts";
import { commandesLecture, lireIdentifiants, lireRetoursLecture, rapprocherNumeros, statutDoigt } from "./identifiants.ts";

test("demande les personnes puis les empreintes, une ligne par commande", () => {
  assert.deepEqual(commandesLecture(), [
    "C:900000000:DATA QUERY tablename=user,fielddesc=Pin\tCardNo,filter=*",
    "C:900000001:DATA QUERY tablename=templatev10,fielddesc=Pin\tFingerID,filter=*",
  ]);
});

test("un badge est présent si la carte a un numéro, jamais gardé", () => {
  const corps = [
    "user uid=1\tcardno=\tpin=1\tpassword=\tname=Agent Un",
    "user uid=8\tcardno=1234567\tpin=1007\tpassword=999999\tname=Agent Sept",
    "user uid=9\tcardno=0\tpin=1008\tname=Agent Huit",
  ].join("\r\n");
  assert.deepEqual(lireIdentifiants("user", corps), [{ numero: "1007", element: "badge" }]);
});

test("d'une empreinte, seuls le numéro et le doigt sont lus", () => {
  const corps = "templatev10 size=8\tuid=2\tpin=1001\tfingerid=5\tvalid=1\ttemplate=AAAApin=9\tresverd=\tendtag=\ntemplatev10 size=8\tuid=3\tpin=1002\tfingerid=3\tvalid=0\ttemplate=BBBB\n";
  assert.deepEqual(lireIdentifiants("templatev10", corps), [{ numero: "1001", element: "5" }]);
});

test("ligne illisible, doigt hors liste ou autre table : rien", () => {
  assert.deepEqual(lireIdentifiants("templatev10", "templatev10 pin=1001\tfingerid=12\tvalid=1\nbruit\n\n"), []);
  assert.deepEqual(lireIdentifiants("biophoto", "biophoto pin=1\tfingerid=1"), []);
});

test("fins de lecture, sans se mélanger aux envois ni aux doigts", () => {
  const corps = "ID=900000000&Return=18&CMD=DATA QUERY\nID=900000001&Return=-629&CMD=DATA QUERY";
  assert.deepEqual(lireRetoursLecture(corps), [{ partie: "badges", nombre: 18 }]);
  assert.deepEqual(lireRetours(corps), []);
  assert.deepEqual(lireRetoursEnrolement("ID=900000002&Return=0&CMD=X"), []);
  assert.deepEqual(lireRetoursLecture("ID=12&Return=0&CMD=DATA UPDATE"), []);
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
