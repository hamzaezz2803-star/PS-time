import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { attribuerNumeros, commandesEnrolement, commandesEnvoi, lireRetours, lireRetoursEnrolement, nomPourBadgeuse, numeroSurBadgeuse, statutEnrolement, statutEnvoi } from "./envoi-employes.ts";

describe("numeroSurBadgeuse", () => {
  it("garde les chiffres du badge, sans les zéros du début", () => {
    assert.equal(numeroSurBadgeuse("B1001"), "1001");
    assert.equal(numeroSurBadgeuse("007"), "7");
    assert.equal(numeroSurBadgeuse("ABC"), null);
    assert.equal(numeroSurBadgeuse("B000"), null);
    assert.equal(numeroSurBadgeuse("1234567890"), null);
  });
});

describe("attribuerNumeros", () => {
  const e = (numeroBadge: string) => ({ numeroBadge });

  it("envoie chaque numéro une seule fois et signale le reste", () => {
    const { aEnvoyer, refuses } = attribuerNumeros([e("B1"), e("1"), e("B2"), e("SANS")]);
    assert.deepEqual(aEnvoyer, [e("1"), e("B2")]);
    assert.deepEqual(refuses, [e("SANS"), e("B1")]);
  });

  it("n'envoie personne si le numéro est partagé sans badge exact", () => {
    const { aEnvoyer, refuses } = attribuerNumeros([e("A5"), e("B5")]);
    assert.deepEqual(aEnvoyer, []);
    assert.equal(refuses.length, 2);
  });
});

describe("commandesEnvoi", () => {
  it("écrit la fiche puis la permission, sans carte ni mot de passe", () => {
    assert.deepEqual(commandesEnvoi(7, "1001", "Karim Benali"), [
      "C:14:DATA UPDATE user Pin=1001\tName=Karim Benali",
      "C:15:DATA UPDATE userauthorize Pin=1001\tAuthorizeTimezoneId=1\tAuthorizeDoorId=1\tDevID=1",
    ]);
  });

  it("retire du nom les séparateurs du protocole", () => {
    assert.equal(nomPourBadgeuse("Ana\tPrivilege=14\n", "Z"), "Ana Privilege 14 Z");
    assert.equal(nomPourBadgeuse("Élodie", "N'Golo"), "Élodie N'Golo");
  });
});

describe("lireRetours", () => {
  it("rend l'envoi, la partie et le code ; ignore le reste", () => {
    assert.deepEqual(lireRetours("ID=14&Return=0&CMD=DATA UPDATE\r\nID=15&Return=-12&CMD=DATA UPDATE\nID=x&Return=0\n"), [
      { numeroEnvoi: 7, partie: "fiche", code: 0 },
      { numeroEnvoi: 7, partie: "permission", code: -12 },
    ]);
  });
});

describe("statutEnvoi", () => {
  it("réussit avec les deux réponses, échoue sur un refus ou un abandon", () => {
    assert.equal(statutEnvoi({ codeFiche: 0, codePermission: 0, estAbandonne: false }), "reussi");
    assert.equal(statutEnvoi({ codeFiche: 0, codePermission: null, estAbandonne: false }), "en_cours");
    assert.equal(statutEnvoi({ codeFiche: 0, codePermission: -1, estAbandonne: false }), "echec");
    assert.equal(statutEnvoi({ codeFiche: null, codePermission: null, estAbandonne: true }), "echec");
  });
});

describe("enregistrement d'un doigt", () => {
  it("envoie la fiche, la permission, puis le doigt choisi (index gauche = 3)", () => {
    const commandes = commandesEnrolement(4, "1001", "Karim Benali", 3);
    assert.equal(commandes.length, 3);
    assert.equal(commandes[2], "C:500000014:ENROLL_FP PIN=1001\tFID=3\tRETRY=3\tOVERWRITE=1");
  });

  it("ne mélange pas ses réponses avec celles des envois", () => {
    const corps = "ID=14&Return=0\nID=500000012&Return=0\nID=500000013&Return=0\nID=500000014&Return=-3";
    assert.deepEqual(lireRetoursEnrolement(corps), [{ numero: 4, code: -3 }]);
    assert.deepEqual(lireRetours(corps), [{ numeroEnvoi: 7, partie: "fiche", code: 0 }]);
  });

  it("donne l'état d'après la réponse, sinon d'après le délai", () => {
    const t = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 10, minutes));
    const statut = (code: number | null, envoyeLe: Date | null, maintenant: Date) => statutEnrolement({ code, demandeLe: t(0), envoyeLe }, maintenant, 120_000, 120_000);
    assert.equal(statut(null, null, t(1)), "en_attente");
    assert.equal(statut(null, null, t(3)), "echec");
    assert.equal(statut(null, t(1), t(2)), "sur_badgeuse");
    assert.equal(statut(null, t(1), t(4)), "echec");
    assert.equal(statut(0, t(1), t(9)), "reussi");
    assert.equal(statut(-3, t(1), t(2)), "echec");
  });
});
