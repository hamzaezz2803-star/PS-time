import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bitsDeFormat, correctionReedSolomon, creerQrCode, traceQr } from "./qr-code.ts";

describe("QR code", () => {
  it("calcule la correction de l'exemple de référence (HELLO WORLD, 1-M)", () => {
    const donnees = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    assert.deepEqual(correctionReedSolomon(donnees, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it("écrit les bits de format de la norme (niveau M)", () => {
    assert.equal(bitsDeFormat(0).toString(2), "101010000010010");
    assert.equal(bitsDeFormat(5).toString(2), "100000011001110");
  });

  it("choisit la plus petite version qui contient le texte, refuse un texte trop long ou vide", () => {
    for (const [longueur, taille] of [[14, 21], [15, 25], [26, 25], [42, 29], [62, 33], [84, 37], [106, 41]]) {
      assert.equal(creerQrCode("a".repeat(longueur))?.length, taille, `${longueur} octets`);
    }
    assert.equal(creerQrCode("a".repeat(107)), null);
    assert.equal(creerQrCode(""), null);
  });

  it("place les trois grands repères", () => {
    const matrice = creerQrCode("https://192.168.1.20") ?? [];
    const fin = matrice.length - 7;
    for (const [x, y] of [[0, 0], [fin, 0], [0, fin]]) {
      assert.deepEqual(matrice[y].slice(x, x + 7), Array(7).fill(true));
      assert.deepEqual(matrice[y + 1].slice(x, x + 7), [true, false, false, false, false, false, true]);
    }
  });

  it("trace les suites de cases noires", () => {
    assert.equal(traceQr([[true, true, false], [false, false, true]]), "M0 0h2v1h-2zM2 1h1v1h-1z");
  });
});
