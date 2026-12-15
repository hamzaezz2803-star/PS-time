import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adressesTelephone, type SituationServeur } from "./acces-telephone.ts";

const SITUATION: SituationServeur = { urlPublique: undefined, origineDeveloppement: null, adressesReseau: [], ports: null };

describe("adressesTelephone", () => {
  it("installation : application et certificat, ports habituels omis", () => {
    assert.deepEqual(
      adressesTelephone({ ...SITUATION, urlPublique: "https://192.168.1.9", adressesReseau: ["192.168.1.20"], ports: { https: 443, http: 80 } }),
      [{ hote: "192.168.1.20", application: "https://192.168.1.20", certificat: "http://192.168.1.20/certificat-ps-time.crt", estReseauLocal: true }],
    );
  });

  it("installation : ports remplacés écrits dans les adresses", () => {
    const [adresse] = adressesTelephone({ ...SITUATION, adressesReseau: ["10.0.0.5"], ports: { https: 8443, http: 8080 } });
    assert.equal(adresse.application, "https://10.0.0.5:8443");
    assert.equal(adresse.certificat, "http://10.0.0.5:8080/certificat-ps-time.crt");
  });

  it("réseau Wi-Fi courant avant les cartes virtuelles, jamais une adresse hors réseau privé", () => {
    const adresses = adressesTelephone({
      ...SITUATION,
      adressesReseau: ["172.20.0.1", "169.254.3.4", "100.80.1.2", "10.0.0.5", "192.168.1.20", "192.168.1.9"],
      ports: { https: 443, http: 80 },
    });
    assert.deepEqual(adresses.map(({ hote }) => hote), ["192.168.1.9", "192.168.1.20", "10.0.0.5", "172.20.0.1"]);
  });

  it("vrai nom de domaine en HTTPS : proposé seul hors installation, sans certificat", () => {
    assert.deepEqual(adressesTelephone({ ...SITUATION, urlPublique: "https://poste.tail1234.ts.net", adressesReseau: ["192.168.1.20"] }), [
      { hote: "poste.tail1234.ts.net", application: "https://poste.tail1234.ts.net", certificat: null, estReseauLocal: false },
    ]);
  });

  it("nom local ou HTTP : aucune adresse", () => {
    for (const urlPublique of ["https://localhost", "https://poste-1", "https://poste-1.local", "http://ps-time.ma", "faux"]) {
      assert.deepEqual(adressesTelephone({ ...SITUATION, urlPublique, adressesReseau: ["192.168.1.20"] }), [], urlPublique);
    }
  });

  it("développement en HTTPS : même port que le navigateur", () => {
    const [adresse] = adressesTelephone({ ...SITUATION, origineDeveloppement: "https://localhost:3000", adressesReseau: ["192.168.1.20"] });
    assert.deepEqual(adresse, { hote: "192.168.1.20", application: "https://192.168.1.20:3000", certificat: null, estReseauLocal: true });
  });
});
