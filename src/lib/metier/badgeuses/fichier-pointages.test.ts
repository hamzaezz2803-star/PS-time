import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cheminDuJour,
  debutReleve,
  employeDuNumeroLocal,
  ENTETE_FICHIER_POINTAGES,
  heureDuPassage,
  intervalleSynchro,
  ligneDuPassage,
  ligneFichier,
  modeDuPassage,
  statutAEcrire,
  transactionsAReprendre,
} from "./fichier-pointages.ts";

describe("ligneFichier", () => {
  it("suit l'ordre de l'en-tête", () => {
    const ligne = ligneFichier({ jour: "2026-12-04", heure: "08:02:15", matricule: "EMP042", nomPrenom: "Zine Alaoui", etat: "entree", mode: "EMPREINTE", idPointeuse: "CKJ0001", statut: "OK" });
    assert.equal(ligne, "2026-12-04;08:02:15;EMP042;Zine Alaoui;ENTREE;EMPREINTE;CKJ0001;OK");
    assert.equal(ligne.split(";").length, ENTETE_FICHIER_POINTAGES.split(";").length);
  });

  it("retire le séparateur et les retours à la ligne d'un nom", () => {
    const ligne = ligneFichier({ jour: "2026-12-04", heure: "12:30:40", matricule: "E;1", nomPrenom: "Sara\nBen;nani", etat: "debut_pause", mode: "BADGE", idPointeuse: "X", statut: "ECHEC" });
    assert.equal(ligne, "2026-12-04;12:30:40;E 1;Sara Ben nani;PAUSE_DEBUT;BADGE;X;ECHEC");
  });

  it("laisse le type vide quand il n'est pas connu", () => {
    const ligne = ligneFichier({ jour: "2026-12-04", heure: "09:00:00", matricule: "", nomPrenom: "Badge 77", etat: null, mode: "INCONNU", idPointeuse: "X", statut: "BADGE_INCONNU" });
    assert.equal(ligne, "2026-12-04;09:00:00;;Badge 77;;INCONNU;X;BADGE_INCONNU");
  });
});

describe("ligneDuPassage", () => {
  const passage = { jour: "2026-12-04", heure: "13:05", secondes: 2, numeroBadge: "17", verification: 3, evenement: 0 };

  it("reprend l'employé reconnu et le moyen", () => {
    const ligne = ligneFichier(ligneDuPassage(passage, { matricule: "EMP017", nomPrenom: "Sara Bennani" }, "entree", "CKJ0001", "ECHEC"));
    assert.equal(ligne, "2026-12-04;13:05:02;EMP017;Sara Bennani;ENTREE;MOT_DE_PASSE;CKJ0001;ECHEC");
  });

  it("garde le numéro lu quand aucun employé n'a ce badge", () => {
    const ligne = ligneFichier(ligneDuPassage(passage, null, null, "CKJ0001", "BADGE_INCONNU"));
    assert.equal(ligne, "2026-12-04;13:05:02;;Badge 17;;MOT_DE_PASSE;CKJ0001;BADGE_INCONNU");
  });
});

describe("intervalleSynchro", () => {
  it("garde une valeur dans les bornes, sinon la valeur par défaut", () => {
    assert.equal(intervalleSynchro("60", 30, 5, 3600), 60);
    assert.equal(intervalleSynchro(undefined, 30, 5, 3600), 30);
    assert.equal(intervalleSynchro("2", 30, 5, 3600), 30);
    assert.equal(intervalleSynchro("abc", 30, 5, 3600), 30);
    assert.equal(intervalleSynchro("12.5", 30, 5, 3600), 30);
  });
});

describe("modeDuPassage", () => {
  it("traduit le moyen reconnu", () => {
    assert.equal(modeDuPassage({ verification: 4, evenement: 0 }), "BADGE");
    assert.equal(modeDuPassage({ verification: 1, evenement: 0 }), "EMPREINTE");
    assert.equal(modeDuPassage({ verification: 3, evenement: 0 }), "MOT_DE_PASSE");
    assert.equal(modeDuPassage({ verification: 15, evenement: 0 }), "VISAGE");
    assert.equal(modeDuPassage({ verification: null, evenement: 0 }), "INCONNU");
  });
});

describe("cheminDuJour et heureDuPassage", () => {
  it("range le fichier par année et par mois", () => {
    assert.deepEqual(cheminDuJour("2026-12-04"), ["2026", "12", "pointages_2026-12-04.txt"]);
  });

  it("écrit les secondes sur deux chiffres", () => {
    assert.equal(heureDuPassage({ heure: "08:02", secondes: 5 }), "08:02:05");
  });
});

describe("employeDuNumeroLocal", () => {
  const liste = [
    { numeroBadge: "B1001", matricule: "E1" },
    { numeroBadge: "0042", matricule: "E2" },
    { numeroBadge: "C42", matricule: "E3" },
  ];

  it("préfère le badge exact, sans tenir compte des majuscules", () => {
    assert.equal(employeDuNumeroLocal(liste, "b1001")?.matricule, "E1");
  });

  it("reconnaît les chiffres du badge s'ils désignent un seul employé", () => {
    assert.equal(employeDuNumeroLocal(liste, "1001")?.matricule, "E1");
  });

  it("ne devine rien si plusieurs badges donnent le même numéro", () => {
    assert.equal(employeDuNumeroLocal(liste, "42"), null);
    assert.equal(employeDuNumeroLocal(liste, "999"), null);
  });
});

describe("transactionsAReprendre", () => {
  const lignes = [{ index: "3" }, { index: "1" }, { index: "2" }, { index: "4" }];

  it("reprend après la dernière transaction arrivée en base, dans l'ordre", () => {
    const { aReprendre, curseurs } = transactionsAReprendre(lignes, { fichier: 3, base: 1 });
    assert.deepEqual(aReprendre.map((ligne) => ligne.index), ["2", "3", "4"]);
    assert.deepEqual(curseurs, { fichier: 3, base: 1 });
  });

  it("repart de zéro si la mémoire de la badgeuse a été vidée", () => {
    const { aReprendre, curseurs } = transactionsAReprendre([{ index: "1" }], { fichier: 40, base: 40 });
    assert.deepEqual(aReprendre.map((ligne) => ligne.index), ["1"]);
    assert.deepEqual(curseurs, { fichier: -1, base: -1 });
  });

  it("ne reprend rien si tout est en base", () => {
    assert.deepEqual(transactionsAReprendre(lignes, { fichier: 4, base: 4 }).aReprendre, []);
  });
});

describe("debutReleve", () => {
  it("relit la dernière transaction traitée, ou part de la première", () => {
    assert.equal(debutReleve({ fichier: -1, base: -1 }), 1);
    assert.equal(debutReleve({ fichier: 58, base: 58 }), 58);
    assert.equal(debutReleve({ fichier: 60, base: 55 }), 55);
  });

  it("ne prend pas « rien de nouveau » pour une mémoire vidée", () => {
    const { aReprendre, curseurs } = transactionsAReprendre([{ index: "58" }], { fichier: 58, base: 58 });
    assert.deepEqual(aReprendre, []);
    assert.deepEqual(curseurs, { fichier: 58, base: 58 });
  });

  it("reprend tout quand les numéros repartent de 1", () => {
    const { aReprendre, curseurs } = transactionsAReprendre([{ index: "1" }, { index: "2" }], { fichier: 58, base: 58 });
    assert.deepEqual(curseurs, { fichier: -1, base: -1 });
    assert.equal(aReprendre.length, 2);
  });
});

describe("statutAEcrire", () => {
  it("écrit une première ligne selon la base", () => {
    assert.equal(statutAEcrire(false, "ok"), "OK");
    assert.equal(statutAEcrire(false, "echec"), "ECHEC");
    assert.equal(statutAEcrire(false, "inconnu"), "BADGE_INCONNU");
    assert.equal(statutAEcrire(false, "non_autorise"), "NON_AUTORISE");
  });

  it("ajoute une ligne de rattrapage, jamais un doublon", () => {
    assert.equal(statutAEcrire(true, "ok"), "RATTRAPE");
    assert.equal(statutAEcrire(true, "echec"), null);
    assert.equal(statutAEcrire(true, "inconnu"), "BADGE_INCONNU");
  });
});
