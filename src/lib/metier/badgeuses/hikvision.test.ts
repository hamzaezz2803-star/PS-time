import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { moyenDuPassage, passagesDeTransactions } from "./adms.ts";
import { employeDuNumeroLocal } from "./fichier-pointages.ts";
import { corpsRechercheEvenements, enteteDigest, ligneDEvenement, lirePageEvenements, lireReponseSadp, sondeSadp } from "./hikvision.ts";

// Valeurs relevées le 18/12/2026 sur un DS-K1T342MFWX-E1 (micrologiciel V4.39.180), heure ramenée
// au bon fuseau : Casablanca est à UTC+0 en décembre 2026 (tzdata 2026c).
const EMPREINTE_ACCEPTEE = { serialNo: 58, time: "2026-12-18T11:38:27+00:00", major: 5, minor: 38, employeeNoString: "1013", currentVerifyMode: "faceOrFpOrCardOrPw" };

describe("ligneDEvenement", () => {
  it("convertit une empreinte acceptée en ligne de mémoire", () => {
    assert.deepEqual(ligneDEvenement(EMPREINTE_ACCEPTEE), { index: "58", pin: "1013", verified: "1", eventtype: "0", time: "2026-12-18 11:38:27" });
  });

  it("ramène l'heure à Casablanca quel que soit le décalage de l'appareil", () => {
    assert.equal(ligneDEvenement({ ...EMPREINTE_ACCEPTEE, time: "2026-12-18T22:08:27+10:30" }).time, "2026-12-18 11:38:27");
  });

  it("marque comme non retenus les refus, la porte et les actions de l'administrateur", () => {
    const refus = ligneDEvenement({ serialNo: 12, time: "2026-12-18T12:18:42+01:00", major: 5, minor: 76 });
    assert.equal(refus.eventtype, "99");
    assert.equal(refus.pin, "");
    assert.equal(ligneDEvenement({ serialNo: 60, time: "2026-12-18T11:38:32+01:00", major: 5, minor: 22 }).eventtype, "99");
    assert.equal(ligneDEvenement({ serialNo: 18, time: "2026-12-18T12:22:28+01:00", major: 3, minor: 80 }).eventtype, "99");
    // Code accepté mais sans numéro d'employé : pas un passage.
    assert.equal(ligneDEvenement({ ...EMPREINTE_ACCEPTEE, employeeNoString: "" }).eventtype, "99");
  });

  it("donne un passage d'empreinte, rattaché au badge B1013 par ses chiffres", () => {
    const [passage] = passagesDeTransactions([ligneDEvenement(EMPREINTE_ACCEPTEE)]);
    assert.equal(passage.numeroBadge, "1013");
    assert.equal(moyenDuPassage(passage), "empreinte");
    assert.deepEqual(employeDuNumeroLocal([{ numeroBadge: "B1013" }], passage.numeroBadge), { numeroBadge: "B1013" });
  });

  it("reconnaît le visage et la carte acceptés", () => {
    assert.equal(ligneDEvenement({ ...EMPREINTE_ACCEPTEE, minor: 75 }).verified, "15");
    assert.equal(ligneDEvenement({ ...EMPREINTE_ACCEPTEE, minor: 1 }).verified, "4");
  });
});

describe("lirePageEvenements", () => {
  it("lit une page et sait s'il en reste", () => {
    const page = lirePageEvenements({ AcsEvent: { responseStatusStrg: "MORE", numOfMatches: 1, InfoList: [EMPREINTE_ACCEPTEE] } });
    assert.equal(page?.encore, true);
    assert.equal(page?.lignes[0].pin, "1013");
    assert.equal(lirePageEvenements({ AcsEvent: { responseStatusStrg: "OK", numOfMatches: 0 } })?.encore, false);
    assert.deepEqual(lirePageEvenements({ AcsEvent: { responseStatusStrg: "NO MATCH" } })?.lignes, []);
  });

  it("rend null pour une réponse inattendue", () => {
    assert.equal(lirePageEvenements({}), null);
    assert.equal(lirePageEvenements({ AcsEvent: { InfoList: [{ serialNo: "x" }] } }), null);
  });
});

describe("corpsRechercheEvenements", () => {
  it("cherche à partir d'un numéro d'événement", () => {
    const { AcsEventCond } = JSON.parse(corpsRechercheEvenements(58, 30));
    assert.equal(AcsEventCond.beginSerialNo, 58);
    assert.equal(AcsEventCond.searchResultPosition, 30);
    assert.equal(AcsEventCond.maxResults, 30);
    assert.equal(AcsEventCond.major, 0);
  });
});

describe("enteteDigest", () => {
  it("calcule la réponse Digest (qop=auth)", () => {
    const md5 = (texte: string) => createHash("md5").update(texte).digest("hex");
    const attendue = md5(`${md5("admin:DS-1:secret")}:abc:00000001:c0ffee:auth:${md5("GET:/ISAPI/System/deviceInfo")}`);
    const entete = enteteDigest('Digest realm="DS-1", qop="auth", nonce="abc"', { methode: "GET", chemin: "/ISAPI/System/deviceInfo", utilisateur: "admin", motDePasse: "secret", cnonce: "c0ffee" });
    assert.match(entete ?? "", new RegExp(`response="${attendue}"`));
    assert.match(entete ?? "", /^Digest username="admin", realm="DS-1", nonce="abc", uri="\/ISAPI\/System\/deviceInfo"/);
  });

  it("rend null si l'appareil ne demande pas Digest", () => {
    assert.equal(enteteDigest('Basic realm="x"', { methode: "GET", chemin: "/", utilisateur: "a", motDePasse: "b", cnonce: "c" }), null);
  });
});

describe("SADP", () => {
  it("prépare une sonde de recherche", () => {
    assert.match(sondeSadp("1234-abcd"), /<Probe><Uuid>1234-abcd<\/Uuid><Types>inquiry<\/Types><\/Probe>/);
  });

  it("lit la réponse d'un terminal", () => {
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?><ProbeMatch><Uuid>1</Uuid><Types>inquiry</Types><DeviceType>201</DeviceType><DeviceDescription>DS-K1T342MFWX-E1</DeviceDescription>' +
      "<DeviceSN>DS-K1T342MFWX-E120250912V0439180ENGM0582629</DeviceSN><MAC>88-de-39-56-2a-9d</MAC><IPv4Address>192.168.1.64</IPv4Address><SoftwareVersion>V4.39.180</SoftwareVersion></ProbeMatch>";
    assert.deepEqual(lireReponseSadp(xml), { adresse: "192.168.1.64", numeroSerie: "DS-K1T342MFWX-E120250912V0439180ENGM0582629", modele: "DS-K1T342MFWX-E1", version: "V4.39.180" });
  });

  it("écarte une réponse sans n° de série ou sans adresse", () => {
    assert.equal(lireReponseSadp("<ProbeMatch><IPv4Address>192.168.1.64</IPv4Address></ProbeMatch>"), null);
    assert.equal(lireReponseSadp("<ProbeMatch><DeviceSN>DS-K1T342MFWX-E1</DeviceSN></ProbeMatch>"), null);
  });
});

describe("revue finale", () => {
  it("I-1 : écart d'heure lu dans la réponse ISAPI, quel que soit le décalage écrit", async () => {
    const { ecartHeureIsapi } = await import("./hikvision.ts");
    const maintenant = new Date("2026-12-18T12:00:00Z");
    assert.equal(ecartHeureIsapi("<Time><localTime>2026-12-18T12:01:00+01:00</localTime></Time>", maintenant), -3540);
    assert.equal(ecartHeureIsapi("<Time><localTime>2026-12-18T12:00:30Z</localTime></Time>", maintenant), 30);
    assert.equal(ecartHeureIsapi("<Time></Time>", maintenant), null);
  });

  it("I-3 : en recherche par période, seules les lignes à partir du n° demandé sont gardées", async () => {
    const { lignesDepuis } = await import("./hikvision.ts");
    assert.deepEqual(lignesDepuis([{ index: "4" }, { index: "60" }, { index: "58" }], 58).map((l) => l.index), ["60", "58"]);
  });
});

describe("envoi des personnes", () => {
  it("fiche d'une personne : numéro, nom, porte 1, jamais de biométrie ni de carte", async () => {
    const { corpsPersonne } = await import("./hikvision.ts");
    const { UserInfo } = JSON.parse(corpsPersonne({ numero: "1013", nom: "Zineb Alaoui" }));
    assert.equal(UserInfo.employeeNo, "1013");
    assert.equal(UserInfo.name, "Zineb Alaoui");
    assert.equal(UserInfo.userType, "normal");
    assert.equal(UserInfo.Valid.enable, true);
    assert.deepEqual(UserInfo.RightPlan, [{ doorNo: 1, planTemplateNo: "1" }]);
    assert.equal(JSON.stringify(UserInfo).match(/card|face|finger|password/i), null);
  });

  it("lit une page de la liste des personnes de l'appareil", async () => {
    const { lirePagePersonnes } = await import("./hikvision.ts");
    const page = lirePagePersonnes({
      UserInfoSearch: { responseStatusStrg: "MORE", numOfMatches: 2, UserInfo: [{ employeeNo: "1013", name: "Zineb Alaoui" }, { employeeNo: "7", name: "Admin" }] },
    });
    assert.deepEqual(page, { personnes: [{ numero: "1013", nom: "Zineb Alaoui" }, { numero: "7", nom: "Admin" }], encore: true });
    assert.deepEqual(lirePagePersonnes({ UserInfoSearch: { responseStatusStrg: "NO MATCH", numOfMatches: 0 } }), { personnes: [], encore: false });
    assert.equal(lirePagePersonnes({ autre: 1 }), null);
  });

  it("n'envoie que les personnes absentes ou au nom changé ; ne retire jamais celles de l'appareil", async () => {
    const { personnesAEnvoyer } = await import("./hikvision.ts");
    const voulues = [
      { numero: "1013", nom: "Zineb Alaoui" },
      { numero: "1014", nom: "Karim Benali" },
      { numero: "1015", nom: "Salma Idrissi" },
    ];
    const presentes = [
      { numero: "1013", nom: "Zineb Alaoui" },
      { numero: "1014", nom: "Karim B." },
      { numero: "7", nom: "Admin" },
    ];
    assert.deepEqual(personnesAEnvoyer(voulues, presentes), { ajouter: [voulues[2]], modifier: [voulues[1]], dejaPresentes: 1 });
  });
});

describe("relecture d'un terminal Hikvision", () => {
  it("lit les nombres de cartes, d'empreintes et de visages de chaque personne", async () => {
    const { lirePagePersonnes } = await import("./hikvision.ts");
    const page = lirePagePersonnes({ UserInfoSearch: { responseStatusStrg: "OK", UserInfo: [{ employeeNo: "1013", name: "Zineb Alaoui", numOfCard: 1, numOfFP: 2, numOfFace: 1 }] } });
    assert.deepEqual(page?.personnes, [{ numero: "1013", nom: "Zineb Alaoui", cartes: 1, empreintes: 2, visages: 1 }]);
  });

  it("donne le badge, le visage et une ligne par empreinte, sans savoir quel doigt", async () => {
    const { identifiantsDesPersonnes } = await import("./hikvision.ts");
    const lus = identifiantsDesPersonnes([
      { numero: "1013", nom: "Zineb Alaoui", cartes: 1, empreintes: 2, visages: 1 },
      { numero: "1014", nom: "Karim Benali", cartes: 0, empreintes: 0, visages: 0 },
      { numero: "1015", nom: "Ancien appareil" },
    ]);
    assert.deepEqual(lus, [
      { numero: "1013", element: "badge" },
      { numero: "1013", element: "visage" },
      { numero: "1013", element: "e1" },
      { numero: "1013", element: "e2" },
    ]);
  });
});

describe("autorisations appliquées par l'appareil", () => {
  it("badgeuse ouverte à tous : validité permanente", async () => {
    const { validiteSurAppareil, VALIDITE_PERMANENTE } = await import("./hikvision.ts");
    assert.deepEqual(validiteSurAppareil(null), VALIDITE_PERMANENTE);
  });

  it("autorisé : du début le plus ancien à la fin la plus lointaine (sans fin : permanente)", async () => {
    const { validiteSurAppareil } = await import("./hikvision.ts");
    assert.deepEqual(validiteSurAppareil([{ dateDebut: "2026-12-15", dateFin: "2026-12-31" }, { dateDebut: "2026-12-20", dateFin: "2027-01-10" }]), {
      debut: "2026-12-15T00:00:00",
      fin: "2027-01-10T23:59:59",
    });
    assert.deepEqual(validiteSurAppareil([{ dateDebut: "2026-12-15", dateFin: null }]), { debut: "2026-12-15T00:00:00", fin: "2037-12-31T23:59:59" });
  });

  it("non autorisé sur une badgeuse réservée : validité terminée, l'appareil refuse", async () => {
    const { validiteSurAppareil, VALIDITE_BLOQUEE } = await import("./hikvision.ts");
    assert.deepEqual(validiteSurAppareil([]), VALIDITE_BLOQUEE);
    assert.ok(VALIDITE_BLOQUEE.fin < "2001");
  });

  it("la fiche envoyée porte la validité de la personne", async () => {
    const { corpsPersonne, VALIDITE_BLOQUEE } = await import("./hikvision.ts");
    const { UserInfo } = JSON.parse(corpsPersonne({ numero: "1023", nom: "Reda Mernissi", validite: VALIDITE_BLOQUEE }));
    assert.deepEqual(UserInfo.Valid, { enable: true, beginTime: VALIDITE_BLOQUEE.debut, endTime: VALIDITE_BLOQUEE.fin, timeType: "local" });
  });

  it("lit la validité de chaque personne de l'appareil", async () => {
    const { lirePagePersonnes } = await import("./hikvision.ts");
    const page = lirePagePersonnes({ UserInfoSearch: { UserInfo: [{ employeeNo: "1023", name: "Reda", Valid: { enable: true, beginTime: "2000-01-01T00:00:00", endTime: "2037-12-31T23:59:59" } }] } });
    assert.deepEqual(page?.personnes[0].validite, { debut: "2000-01-01T00:00:00", fin: "2037-12-31T23:59:59" });
  });

  it("modifie une personne dont la validité a changé ; bloque un employé présent mais non autorisé, sans jamais l'ajouter", async () => {
    const { personnesAEnvoyer, VALIDITE_PERMANENTE, VALIDITE_BLOQUEE } = await import("./hikvision.ts");
    const presentes = [
      { numero: "1013", nom: "Zineb Alaoui", validite: VALIDITE_PERMANENTE },
      { numero: "1023", nom: "Reda Mernissi", validite: VALIDITE_PERMANENTE },
      { numero: "1024", nom: "Ghita Lamrani", validite: VALIDITE_BLOQUEE },
      { numero: "7", nom: "Admin", validite: VALIDITE_PERMANENTE },
    ];
    const voulues = [{ numero: "1013", nom: "Zineb Alaoui", validite: { debut: "2026-12-18T00:00:00", fin: "2037-12-31T23:59:59" } }];
    const bloquees = [
      { numero: "1023", nom: "Reda Mernissi", validite: VALIDITE_BLOQUEE },
      { numero: "1024", nom: "Ghita Lamrani", validite: VALIDITE_BLOQUEE },
      { numero: "1099", nom: "Absent de l'appareil", validite: VALIDITE_BLOQUEE },
    ];
    const resultat = personnesAEnvoyer(voulues, presentes, bloquees);
    assert.deepEqual(resultat.ajouter, []);
    assert.deepEqual(resultat.modifier, [voulues[0], bloquees[0]]);
  });

  it("sans ajout (changement d'autorisation) : seules les personnes déjà sur l'appareil changent", async () => {
    const { personnesAEnvoyer } = await import("./hikvision.ts");
    const resultat = personnesAEnvoyer([{ numero: "1015", nom: "Nouveau" }], [], [], { ajouter: false });
    assert.deepEqual(resultat.ajouter, []);
  });
});
