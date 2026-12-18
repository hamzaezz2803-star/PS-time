import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { changementIdentifiants, etatIdentifiants } from "./identifiants-appareil.ts";

const enregistres = { identifiant: "admin", motDePasseChiffre: "CHIFFRE" };

describe("changementIdentifiants", () => {
  it("identifiant effacé : tout est retiré", () => {
    assert.deepEqual(changementIdentifiants(enregistres, { identifiant: null, motDePasseChiffre: undefined }), {
      ok: true,
      colonnes: { identifiantAppareil: null, motDePasseChiffre: null, identifiantsRefusesLe: null },
    });
  });

  it("nouveau mot de passe : enregistré, et le refus précédent oublié", () => {
    assert.deepEqual(changementIdentifiants(enregistres, { identifiant: "admin", motDePasseChiffre: "NOUVEAU" }), {
      ok: true,
      colonnes: { identifiantAppareil: "admin", motDePasseChiffre: "NOUVEAU", identifiantsRefusesLe: null },
    });
  });

  it("mot de passe laissé vide : rien ne change, sauf un identifiant modifié", () => {
    assert.deepEqual(changementIdentifiants(enregistres, { identifiant: "admin", motDePasseChiffre: undefined }), { ok: true, colonnes: {} });
    assert.deepEqual(changementIdentifiants(enregistres, { identifiant: "pointage", motDePasseChiffre: undefined }), {
      ok: true,
      colonnes: { identifiantAppareil: "pointage", motDePasseChiffre: "CHIFFRE", identifiantsRefusesLe: null },
    });
  });

  it("identifiant sans aucun mot de passe enregistré : refusé", () => {
    assert.deepEqual(changementIdentifiants({ identifiant: null, motDePasseChiffre: null }, { identifiant: "admin", motDePasseChiffre: undefined }), { ok: false });
  });
});

describe("etatIdentifiants", () => {
  it("dit ce qu'il faut faire, selon la marque", () => {
    assert.equal(etatIdentifiants("zkteco", null, null), "inutiles");
    assert.equal(etatIdentifiants("hikvision", null, null), "a_saisir");
    assert.equal(etatIdentifiants("hikvision", "admin", null), "enregistres");
    assert.equal(etatIdentifiants("hikvision", "admin", new Date()), "refuses");
  });
});
