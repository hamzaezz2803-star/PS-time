import assert from "node:assert/strict";
import { test } from "node:test";
import { commandeAdresse, lireRetourAdresse, refusAdresse, statutAdresse } from "./adresse.ts";

test("refuse une adresse invalide, identique, d'un autre réseau ou déjà prise", () => {
  const refus = (nouvelle: string) => refusAdresse("192.168.1.201", nouvelle, ["192.168.1.10"]);
  assert.equal(refus("192.168.1.50"), null);
  assert.equal(refus("8.8.8.8"), "invalide");
  assert.equal(refus("192.168.1.0"), "invalide");
  assert.equal(refus("192.168.1.255"), "invalide");
  assert.equal(refus("192.168.1.5,NetMask=0"), "invalide");
  assert.equal(refus("192.168.1.201"), "identique");
  assert.equal(refus("192.168.11.50"), "autre_reseau");
  assert.equal(refus("192.168.1.10"), "prise");
});

test("commande et réponse", () => {
  assert.equal(commandeAdresse("192.168.1.50"), "C:900000100:SET OPTIONS IPAddress=192.168.1.50");
  assert.equal(lireRetourAdresse("ID=900000100&Return=0&CMD=SET OPTIONS"), 0);
  assert.equal(lireRetourAdresse("ID=900000100&Return=-1&CMD=SET OPTIONS"), -1);
  assert.equal(lireRetourAdresse("ID=900000000&Return=18&CMD=DATA QUERY"), null);
});

test("suivi : en attente, puis échec si refusée ou sans nouvel appel à temps", () => {
  const demandeeLe = new Date("2026-12-01T10:00:00Z");
  const apres = (secondes: number) => new Date(demandeeLe.getTime() + secondes * 1000);
  assert.equal(statutAdresse({ demandeeLe, code: 0 }, apres(60), 300_000), "en_attente");
  assert.equal(statutAdresse({ demandeeLe, code: -1 }, apres(1), 300_000), "echec");
  assert.equal(statutAdresse({ demandeeLe, code: 0 }, apres(301), 300_000), "echec");
});
