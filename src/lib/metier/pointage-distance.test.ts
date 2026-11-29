import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adresseCarteIntegree, detecterAppareil, etatDetecte, identifiantDepuisMatricule, lienCarte, photoPointageValide, positionValide, typesAutorises } from "./pointage-distance.ts";

describe("identifiantDepuisMatricule", () => {
  it("met le matricule en minuscules", () => {
    assert.equal(identifiantDepuisMatricule(" T001 "), "t001");
    assert.equal(identifiantDepuisMatricule("emp-2026_01.a"), "emp-2026_01.a");
  });
  it("refuse un matricule trop court ou avec accent", () => {
    assert.equal(identifiantDepuisMatricule("T1"), null);
    assert.equal(identifiantDepuisMatricule("É001"), null);
  });
});

describe("detecterAppareil", () => {
  it("reconnaît un téléphone", () => {
    assert.equal(detecterAppareil("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), "telephone");
    assert.equal(detecterAppareil("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36"), "telephone");
  });
  it("reconnaît une tablette", () => {
    assert.equal(detecterAppareil("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)"), "tablette");
    assert.equal(detecterAppareil("Mozilla/5.0 (Linux; Android 13; SM-X200) Safari/537.36"), "tablette");
  });
  it("considère le reste comme un ordinateur", () => {
    assert.equal(detecterAppareil("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0"), "pc");
    assert.equal(detecterAppareil(""), "pc");
  });
});

describe("positionValide", () => {
  it("accepte une position de Casablanca", () => {
    assert.equal(positionValide({ latitude: 33.5731, longitude: -7.5898, precisionMetres: 12 }), true);
  });
  it("refuse des coordonnées hors bornes ou une précision inconnue", () => {
    assert.equal(positionValide({ latitude: 91, longitude: 0, precisionMetres: 5 }), false);
    assert.equal(positionValide({ latitude: 0, longitude: -181, precisionMetres: 5 }), false);
    assert.equal(positionValide({ latitude: 0, longitude: 0, precisionMetres: -1 }), false);
    assert.equal(positionValide({ latitude: Number.NaN, longitude: 0, precisionMetres: 5 }), false);
  });
});

describe("cartes", () => {
  it("centre la carte intégrée sur un repère fixe", () => {
    const adresse = adresseCarteIntegree(33.5731, -7.5898);
    assert.match(adresse, /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?/);
    assert.match(adresse, /marker=33\.5731,-7\.5898$/);
    assert.match(adresse, /bbox=-7\.5938,33\.5691,-7\.5858,33\.5771/);
  });
  it("donne un lien vers la position", () => {
    assert.equal(lienCarte(33.5731, -7.5898), "https://www.openstreetmap.org/?mlat=33.5731&mlon=-7.5898#map=17/33.5731/-7.5898");
  });
});

describe("etatDetecte", () => {
  it("détecte l'entrée, puis la sortie, d'après le dernier pointage de présence du jour", () => {
    assert.equal(etatDetecte("presence", []), "entree");
    assert.equal(etatDetecte("presence", ["entree"]), "sortie");
    assert.equal(etatDetecte("presence", ["entree", "sortie"]), "entree");
    // Les pauses et les autres types ne comptent pas pour la présence.
    assert.equal(etatDetecte("presence", ["entree", "debut_pause", "fin_pause", "debut_mission"]), "sortie");
  });
  it("fait de même pour la mission et les heures sup., chacune de son côté", () => {
    assert.equal(etatDetecte("mission", ["entree"]), "debut_mission");
    assert.equal(etatDetecte("mission", ["entree", "debut_mission"]), "fin_mission");
    assert.equal(etatDetecte("heures_sup", ["debut_mission", "debut_heures_sup", "fin_mission"]), "fin_heures_sup");
    assert.equal(etatDetecte("heures_sup", ["debut_heures_sup", "fin_heures_sup"]), "debut_heures_sup");
  });
});

describe("typesAutorises", () => {
  it("accorde toujours la présence, puis les types accordés dans l'ordre d'une journée", () => {
    assert.deepEqual(typesAutorises([]), ["presence"]);
    assert.deepEqual(typesAutorises(["heures_sup", "mission"]), ["presence", "mission", "heures_sup"]);
  });
});

describe("photoPointageValide", () => {
  const jpeg = (taille: number) => {
    const octets = new Uint8Array(taille);
    octets.set([0xff, 0xd8, 0xff]);
    return octets;
  };
  it("accepte un JPEG de 200 Ko au plus", () => {
    assert.equal(photoPointageValide(jpeg(50_000)), true);
    assert.equal(photoPointageValide(jpeg(204_800)), true);
  });
  it("refuse une image trop lourde, vide ou d'un autre format", () => {
    assert.equal(photoPointageValide(jpeg(204_801)), false);
    assert.equal(photoPointageValide(new Uint8Array()), false);
    assert.equal(photoPointageValide(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), false);
  });
});
