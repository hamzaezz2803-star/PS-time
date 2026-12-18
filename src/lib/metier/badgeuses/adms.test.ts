import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estEnLigne, estNumeroSerie, estPassageReussi, lireIdentite, lirePassages, moyenDuPassage, passagesDeTransactions, reponseConnexion, transactionsNouvelles } from "./adms.ts";
import { encoderHeure } from "./protocole-zk.ts";

describe("estNumeroSerie", () => {
  it("accepte lettres et chiffres seulement", () => {
    assert.equal(estNumeroSerie("ABC1262000399"), true);
    assert.equal(estNumeroSerie("ABC'; DROP"), false);
    assert.equal(estNumeroSerie(""), false);
    assert.equal(estNumeroSerie(null), false);
  });

  it("accepte le long n° de série d'une Hikvision, avec tirets, jusqu'à 60 caractères", () => {
    assert.equal(estNumeroSerie("DS-K1T342MFWX-E120250912V0439180ENGM0582629"), true);
    assert.equal(estNumeroSerie("AB-12"), false);
    assert.equal(estNumeroSerie("A".repeat(61)), false);
    assert.equal(estNumeroSerie("ABC 123"), false);
  });
});

describe("lireIdentite", () => {
  it("lit le modèle et la version, caractères non imprimables retirés", () => {
    assert.deepEqual(lireIdentite("DeviceType=acc,~DeviceName=F22\u0007,FirmVer=Ver 1.2.3,PushVersion=3.1.2"), { modele: "F22", version: "Ver 1.2.3" });
    assert.deepEqual(lireIdentite(""), { modele: null, version: null });
  });
});

describe("lirePassages", () => {
  it("lit un passage en temps réel", () => {
    const corps = "time=2026-12-01 08:05:09\tpin=12\tcardno=0\teventaddr=1\tevent=0\tinoutstatus=0\tverifytype=1\tindex=21\r\n";
    assert.deepEqual(lirePassages(corps), [{ numeroBadge: "12", jour: "2026-12-01", heure: "08:05", secondes: 9, evenement: 0, verification: 1 }]);
  });

  it("lit une transaction à l'heure codée", () => {
    const code = encoderHeure({ annee: 2026, mois: 12, jour: 1, heures: 18, minutes: 0, secondes: 3 });
    const corps = `transaction cardno=0\tpin=7\tverified=1\tdoorid=1\teventtype=0\tinoutstate=0\ttime_second=${code}\tindex=2`;
    assert.deepEqual(lirePassages(corps), [{ numeroBadge: "7", jour: "2026-12-01", heure: "18:00", secondes: 3, evenement: 0, verification: 1 }]);
  });

  it("ignore un événement sans personne, une ligne incomplète ou illisible", () => {
    const corps = ["time=2026-12-01 08:05:09\tpin=0\tevent=206", "", "time=demain\tpin=1\tevent=0", "pin=1\tevent=0", "time=2026-12-01 08:05:09\tpin=1;2\tevent=0"].join("\n");
    assert.deepEqual(lirePassages(corps), []);
  });
});

describe("lecture directe", () => {
  const ligne = (index: number) => ({ index: String(index), pin: "1007", verified: "4", eventtype: "3", time_second: String(encoderHeure({ annee: 2026, mois: 12, jour: 1, heures: 17, minutes: 45, secondes: 53 })) });

  it("donne les mêmes passages qu'un envoi", () => {
    assert.deepEqual(passagesDeTransactions([ligne(5), { ...ligne(6), pin: "0" }]), [{ numeroBadge: "1007", jour: "2026-12-01", heure: "17:45", secondes: 53, evenement: 3, verification: 4 }]);
  });

  it("ne garde que les lignes nouvelles, toutes au démarrage ou si la mémoire a été vidée", () => {
    const lignes = [ligne(1), ligne(2), ligne(3)];
    const gardees = (dernier: number | null) => transactionsNouvelles(lignes, dernier).nouvelles.map(({ index }) => index);
    assert.deepEqual(gardees(null), ["1", "2", "3"]);
    assert.deepEqual(gardees(2), ["3"]);
    assert.deepEqual(gardees(3), []);
    assert.deepEqual(gardees(90), ["1", "2", "3"]);
    assert.equal(transactionsNouvelles(lignes, 2).dernier, 3);
    assert.equal(transactionsNouvelles([], 3).dernier, 0);
  });
});

describe("moyenDuPassage", () => {
  it("distingue empreinte, mot de passe et carte", () => {
    assert.equal(moyenDuPassage({ verification: 1, evenement: 0 }), "empreinte");
    assert.equal(moyenDuPassage({ verification: 3, evenement: 0 }), "mot_de_passe");
    assert.equal(moyenDuPassage({ verification: 4, evenement: 0 }), "carte");
  });

  it("reconnaît le visage (code 15)", () => {
    assert.equal(moyenDuPassage({ verification: 15, evenement: 0 }), "visage");
  });

  it("se sert de l'événement si le code ne tranche pas, sinon ne devine rien", () => {
    assert.equal(moyenDuPassage({ verification: 6, evenement: 14 }), "empreinte");
    assert.equal(moyenDuPassage({ verification: 6, evenement: 0 }), null);
    assert.equal(moyenDuPassage({ verification: null, evenement: 0 }), null);
  });
});

describe("estPassageReussi", () => {
  it("garde les ouvertures normales, jamais un refus ni une personne inconnue", () => {
    assert.equal(estPassageReussi(0), true);
    assert.equal(estPassageReussi(14), true);
    assert.equal(estPassageReussi(23), false);
    assert.equal(estPassageReussi(27), false);
    assert.equal(estPassageReussi(34), false);
  });
});

describe("reponseConnexion", () => {
  it("ne demande que les passages, jamais les empreintes", () => {
    const reponse = reponseConnexion("CODE", "SESSION");
    assert.match(reponse, /^registry=ok\nRegistryCode=CODE\n/);
    assert.match(reponse, /\nTransTables=Transaction\n/);
  });
});

describe("estEnLigne", () => {
  it("compare au délai", () => {
    const maintenant = new Date("2026-12-01T10:00:00Z");
    assert.equal(estEnLigne(new Date("2026-12-01T09:59:00Z"), maintenant, 60_000), true);
    assert.equal(estEnLigne(new Date("2026-12-01T09:58:59Z"), maintenant, 60_000), false);
  });
});
