import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { schemaCopieLocale } from "../../validation/service-pointages.ts";
import { doitReessayer } from "./refus-identifiants.ts";

describe("doitReessayer", () => {
  it("n'insiste pas avec des identifiants déjà refusés (l'appareil bloquerait le compte)", () => {
    assert.equal(doitReessayer(new Map([["b1", "X"]]), "b1", "X"), false);
  });

  it("réessaie dès que les identifiants changent, ou s'ils n'ont jamais été refusés", () => {
    assert.equal(doitReessayer(new Map([["b1", "X"]]), "b1", "Y"), true);
    assert.equal(doitReessayer(new Map(), "b1", "X"), true);
    assert.equal(doitReessayer(new Map([["b1", "X"]]), "b2", "X"), true);
  });
});

describe("schemaCopieLocale", () => {
  it("relit une copie écrite avant les marques comme des ZKTeco sans identifiants", () => {
    const copie = schemaCopieLocale.parse({ badgeuses: [{ id: "b1", numeroSerie: "ABC123456", modele: null, adresse: "192.168.1.10" }], employes: [] });
    assert.equal(copie.badgeuses[0].marque, "zkteco");
    assert.equal(copie.badgeuses[0].identifiant, null);
    assert.equal(copie.badgeuses[0].motDePasseChiffre, null);
  });
});

describe("cleIdentifiants (revue I-2)", () => {
  it("un identifiant corrigé avec le même mot de passe est réessayé", async () => {
    const { cleIdentifiants } = await import("./refus-identifiants.ts");
    const refus = new Map([["b1", cleIdentifiants("amin", "X")]]);
    assert.equal(doitReessayer(refus, "b1", cleIdentifiants("admin", "X")), true);
    assert.equal(doitReessayer(refus, "b1", cleIdentifiants("amin", "X")), false);
  });
});
