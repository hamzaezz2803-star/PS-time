import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estEnLigne, estNumeroSerie, estPassageReussi, lireIdentite, lirePassages,
  moyenDuPassage, reponseConnexion } from "./adms.ts";
import { encoderHeure } from "./protocole-zk.ts";

describe("estNumeroSerie", () => {
  it("accepte lettres et chiffres seulement", () => {
    assert.equal(estNumeroSerie("ABC1262000399"), true);
    assert.equal(estNumeroSerie("ABC'; DROP"), false);
    assert.equal(estNumeroSerie(""), false);
    assert.equal(estNumeroSerie(null), false);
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

describe("moyenDuPassage", () => {
  it("distingue empreinte, mot de passe et carte", () => {
    assert.equal(moyenDuPassage({ verification: 1, evenement: 0 }), "empreinte");
    assert.equal(moyenDuPassage({ verification: 3, evenement: 0 }), "mot_de_passe");
    assert.equal(moyenDuPassage({ verification: 4, evenement: 0 }), "carte");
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
