import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { demandeMorceau, demandeTampon, morceaux, pointagesDuTampon, TAILLE_MORCEAU_ZK, tailleDuTampon } from "./journal-zk.ts";
import { encoderHeure } from "./protocole-zk.ts";

const HEURE = encoderHeure({ annee: 2026, mois: 12, jour: 6, heures: 8, minutes: 2, secondes: 15 });

/** Tampon : 4 octets de taille, puis les enregistrements tels que la badgeuse les écrit. */
function tampon(enregistrements: Uint8Array[]): Uint8Array {
  const total = enregistrements.reduce((somme, e) => somme + e.length, 0);
  const octets = new Uint8Array(4 + total);
  new DataView(octets.buffer).setUint32(0, total, true);
  let position = 4;
  for (const e of enregistrements) {
    octets.set(e, position);
    position += e.length;
  }
  return octets;
}

function enregistrement40(uid: number, identifiant: string, verification: number, heure: number): Uint8Array {
  const octets = new Uint8Array(40);
  const vue = new DataView(octets.buffer);
  vue.setUint16(0, uid, true);
  octets.set(new TextEncoder().encode(identifiant), 2);
  vue.setUint8(26, verification);
  vue.setUint32(27, heure, true);
  return octets;
}

describe("demandes du tampon", () => {
  it("demande le journal des pointages en tampon (1, commande 13, puis 8 octets nuls)", () => {
    assert.deepEqual(Array.from(demandeTampon(13)), [1, 13, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("découpe un grand tampon en morceaux et lit la taille annoncée", () => {
    assert.deepEqual(morceaux(TAILLE_MORCEAU_ZK + 10), [
      { debut: 0, taille: TAILLE_MORCEAU_ZK },
      { debut: TAILLE_MORCEAU_ZK, taille: 10 },
    ]);
    assert.deepEqual(Array.from(demandeMorceau(5, 300)), [5, 0, 0, 0, 0x2c, 1, 0, 0]);
    assert.equal(tailleDuTampon(new Uint8Array([0, 0x10, 0x27, 0, 0])), 10_000);
    assert.equal(tailleDuTampon(new Uint8Array([0, 1])), null);
  });
});

describe("pointagesDuTampon", () => {
  it("lit les enregistrements de 40 octets comme des lignes de transaction", () => {
    const lignes = pointagesDuTampon(tampon([enregistrement40(3, "1001", 1, HEURE), enregistrement40(4, "", 2, HEURE + 60)]), 2);
    assert.deepEqual(lignes, [
      { index: "1", pin: "1001", verified: "1", eventtype: "0", time_second: String(HEURE) },
      // Sans identifiant écrit : le numéro interne de l'utilisateur ; badge (2) traduit en 4.
      { index: "2", pin: "4", verified: "4", eventtype: "0", time_second: String(HEURE + 60) },
    ]);
  });

  it("lit les formats anciens de 16 et 8 octets", () => {
    const seize = new Uint8Array(16);
    new DataView(seize.buffer).setUint32(0, 2002, true);
    new DataView(seize.buffer).setUint32(4, HEURE, true);
    seize[8] = 0;
    assert.deepEqual(pointagesDuTampon(tampon([seize]), 1), [{ index: "1", pin: "2002", verified: "3", eventtype: "0", time_second: String(HEURE) }]);

    const huit = new Uint8Array(8);
    new DataView(huit.buffer).setUint16(0, 7, true);
    huit[2] = 15;
    new DataView(huit.buffer).setUint32(3, HEURE, true);
    assert.deepEqual(pointagesDuTampon(tampon([huit]), 1), [{ index: "1", pin: "7", verified: "15", eventtype: "0", time_second: String(HEURE) }]);
  });

  it("garde inconnu un code de vérification non reconnu et saute un enregistrement illisible", () => {
    const lignes = pointagesDuTampon(tampon([enregistrement40(1, "12", 9, HEURE), enregistrement40(2, "a b", 1, HEURE)]), 2);
    assert.deepEqual(lignes, [{ index: "1", pin: "12", verified: "", eventtype: "0", time_second: String(HEURE) }]);
  });

  it("garde tous les pointages lus quand un pointage arrive entre le nombre et le tampon", () => {
    const lignes = pointagesDuTampon(tampon([enregistrement40(1, "12", 1, HEURE), enregistrement40(2, "13", 1, HEURE)]), 1);
    assert.deepEqual(lignes?.map((ligne) => ligne.index), ["1", "2"]);
  });

  it("signale un tampon illisible, distinct d'une mémoire vide", () => {
    assert.equal(pointagesDuTampon(tampon([new Uint8Array(30)]), 1), null);
    assert.deepEqual(pointagesDuTampon(new Uint8Array(), 0), []);
  });
});
