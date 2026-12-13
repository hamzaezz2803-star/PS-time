import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ProfilHoraire } from "../../../types/index.ts";
import { TEXTES_VARIABLES } from "../../textes/variables-compteurs.ts";
import { PLAGES_JOURNEE_TYPE } from "../profil-horaire.ts";
import { calculerJours, debutDuChargement, type CacheFormules, type Calcul, type DefinitionCompteur } from "./calcul.ts";
import { debutDuCumul, joursEntre, lireJourDuMois, moisDe, semaineDe } from "./periodes.ts";
import { horaireDuProfil, VARIABLES_COMPTEURS, variablesDuJour, variablesPour, type HorairePrevu, type JourService } from "./variables.ts";

// Données fictives. 08:00-12:00 et 14:00-18:00 fixes (journée type) : 480 minutes prévues.
const h = (heures: number, minutes = 0) => heures * 60 + minutes;
const JOURNEE: HorairePrevu = { debutPrevu: h(8), finPrevue: h(18), dureePrevue: 480, estBadge: true };
const jour = (date: string, pointages: number[], horaire: HorairePrevu | null = JOURNEE): JourService => ({ jour: date, horaire, pointages });

describe("périodes", () => {
  it("semaine du lundi au dimanche, même à cheval sur deux mois", () => {
    assert.deepEqual(semaineDe("2026-11-18"), { debut: "2026-11-16", fin: "2026-11-22" });
    assert.deepEqual(semaineDe("2026-11-22"), { debut: "2026-11-16", fin: "2026-11-22" });
    assert.deepEqual(semaineDe("2026-12-01"), { debut: "2026-11-30", fin: "2026-12-06" });
  });

  it("mois complet, février bissextile compris", () => {
    assert.deepEqual(moisDe("2026-11-17"), { debut: "2026-11-01", fin: "2026-11-30" });
    assert.deepEqual(moisDe("2028-02-10"), { debut: "2028-02-01", fin: "2028-02-29" });
    assert.equal(joursEntre("2026-12-30", "2027-01-02").length, 4);
  });

  it("début du cumul : lundi, 1er du mois ou 1er janvier", () => {
    assert.equal(debutDuCumul("2026-12-03", "SEMAINE"), "2026-11-30");
    assert.equal(debutDuCumul("2026-12-03", "MOIS"), "2026-12-01");
    assert.equal(debutDuCumul("2026-12-03", "ANNEE"), "2026-01-01");
  });

  it("début du cumul selon le mois comptable (26 au 25)", () => {
    assert.equal(debutDuCumul("2026-12-10", "MOIS", 26), "2026-11-26");
    assert.equal(debutDuCumul("2026-12-25", "MOIS", 26), "2026-11-26");
    assert.equal(debutDuCumul("2026-12-26", "MOIS", 26), "2026-12-26");
    assert.equal(debutDuCumul("2027-01-05", "MOIS", 26), "2026-12-26");
    assert.equal(debutDuCumul("2027-01-20", "ANNEE", 26), "2026-01-26");
    assert.equal(debutDuCumul("2027-01-26", "ANNEE", 26), "2027-01-26");
    assert.equal(debutDuCumul("2026-12-03", "SEMAINE", 26), "2026-11-30");
  });

  it("lit le premier jour du mois comptable saisi", () => {
    assert.equal(lireJourDuMois("26", 28), 26);
    assert.equal(lireJourDuMois(" 1 ", 28), 1);
    assert.deepEqual(["0", "29", "d", "", "2.5", "-3"].map((texte) => lireJourDuMois(texte, 28)), [null, null, null, null, null, null]);
  });
});

describe("variables d'une journée", () => {
  it("calcule durées, retard et départ anticipé", () => {
    const valeurs = variablesDuJour(jour("2026-11-16", [h(8, 12), h(12), h(14), h(17, 50)]));
    assert.deepEqual(valeurs, {
      DUREE_PREVUE_MIN: 480,
      DUREE_TRAVAILLEE_MIN: 458,
      DUREE_VALIDEE_MIN: 458,
      DUREE_TOTALE_MIN: 458,
      DEBIT_CREDIT_MIN: -22,
      DEBUT_PREVU_MIN: 480,
      FIN_PREVUE_MIN: 1080,
      ARRIVEE_MIN: 492,
      DEPART_MIN: 1070,
      DUREE_PAUSE_MIN: 120,
      JOUR_SEMAINE: 1,
      JOUR_MOIS: 16,
      MOIS: 11,
      NUMERO_SEMAINE: 47,
      JOUR_REPOS: 0,
      JOUR_FERIE: 0,
      RETARD_MIN: 12,
      AVANCE_MIN: 0,
      DEPART_ANTICIPE_MIN: 10,
      DEPASSEMENT_MIN: 0,
      NB_POINTAGES: 4,
      A_HORAIRE: 1,
      PRESENT: 1,
      DUREE_NUIT_MIN: 0,
      // Événements non chargés : variables d'événement inconnues, jamais 0.
      DUREE_ABSENCE_MIN: null,
      DUREE_EVT_PRESENCE_MIN: null,
      JOURS_ABSENCE: null,
      JOURS_NON_PAYES: null,
      NB_JOURS: 1,
      NB_JOURS_PLANIFIES: 1,
      NB_JOURS_TRAVAILLES: 1,
      NB_ABSENCES: 0,
      NB_JOURS_INCOMPLETS: 0,
    });
  });

  it("calcule l'avance et le dépassement (pointages dans le désordre)", () => {
    const valeurs = variablesDuJour(jour("2026-11-16", [h(18, 30), h(7, 45)]));
    assert.equal(valeurs.AVANCE_MIN, 15);
    assert.equal(valeurs.RETARD_MIN, 0);
    assert.equal(valeurs.DEPASSEMENT_MIN, 30);
  });

  it("laisse inconnu ce qui ne peut pas être calculé, jamais 0", () => {
    const seul = variablesDuJour(jour("2026-11-16", [h(8)]));
    assert.equal(seul.DUREE_TRAVAILLEE_MIN, null);
    assert.equal(seul.DEPART_ANTICIPE_MIN, null);
    const absent = variablesDuJour(jour("2026-11-16", []));
    assert.equal(absent.RETARD_MIN, null);
    assert.equal(absent.PRESENT, 0);
    const sansHoraire = variablesDuJour(jour("2026-11-22", [h(9), h(11)], null));
    assert.equal(sansHoraire.DUREE_PREVUE_MIN, null);
    assert.equal(sansHoraire.RETARD_MIN, null);
    assert.equal(sansHoraire.DUREE_TRAVAILLEE_MIN, 120);
    assert.equal(sansHoraire.A_HORAIRE, 0);
  });

  it("considère présent aux heures prévues un profil non badgé", () => {
    const valeurs = variablesDuJour(jour("2026-11-16", [], { ...JOURNEE, estBadge: false }));
    assert.equal(valeurs.PRESENT, 1);
    assert.equal(valeurs.DUREE_TRAVAILLEE_MIN, 480);
    assert.equal(valeurs.RETARD_MIN, 0);
    assert.equal(valeurs.NB_POINTAGES, 0);
  });

  it("déduit l'horaire prévu d'un profil : plages fixes", () => {
    const profil: ProfilHoraire = { id: "j8", code: "J8", nom: "Journée", type: "travail", estBadge: true, repasMinimumMinutes: null, repasMaximumMinutes: null, plages: PLAGES_JOURNEE_TYPE };
    const horaire = horaireDuProfil(profil);
    assert.ok(horaire);
    assert.equal(horaire.dureePrevue, profil.plages.filter((p) => p.type === "fixe").reduce((t, p) => t + p.fin - p.debut, 0));
    assert.ok(horaire.debutPrevu < horaire.finPrevue);
  });
});

describe("variables du jour", () => {
  it("compte le jour (NB_ à 1 ou 0)", () => {
    const incomplet = variablesDuJour(jour("2026-11-17", [h(8, 5)]));
    assert.equal(incomplet.NB_JOURS_INCOMPLETS, 1);
    const absent = variablesDuJour(jour("2026-11-18", []));
    assert.equal(absent.NB_ABSENCES, 1);
    const repos = variablesDuJour(jour("2026-11-21", [], null));
    assert.equal(repos.NB_JOURS_PLANIFIES, 0);
    assert.equal(repos.NB_ABSENCES, 0);
  });

  it("chaque variable a un texte d'aide", () => {
    assert.ok(variablesPour().includes("NB_ABSENCES"));
    for (const variable of VARIABLES_COMPTEURS) assert.ok(TEXTES_VARIABLES[variable.nom].libelle);
  });
});

const valeur = (calcul: Calcul) => (calcul.ok ? calcul.valeur : "erreur" in calcul ? calcul.erreur.code : calcul.raison);

describe("variation et cumul", () => {
  // Lundi 16 au mercredi 18 novembre, après une première quinzaine sans horaire.
  const jours = [
    ...joursEntre("2026-11-01", "2026-11-15").map((date) => jour(date, [], null)),
    jour("2026-11-16", [h(8, 10), h(18)]),
    jour("2026-11-17", [h(8, 20), h(17)]),
    jour("2026-11-18", [h(9)]),
  ];
  const compteur = (id: string, formule: string, remiseCumul: DefinitionCompteur["remiseCumul"] = "MOIS", departDroit: string | null = null): DefinitionCompteur => ({ id, version: 1, formule, remiseCumul, departDroit });

  it("donne V du jour et C = cumul de la veille + V", () => {
    const resultat = calculerJours([compteur("RETARD", "RETARD_MIN")], jours, "2026-11-16");
    assert.deepEqual(
      resultat.map((j) => [j.jour, valeur(j.valeurs[0].variation), valeur(j.valeurs[0].cumul)]),
      [["2026-11-16", 10, 10], ["2026-11-17", 20, 30], ["2026-11-18", 60, 90]],
    );
    assert.equal(resultat[0].valeurs[0].debutCumul, "2026-11-01");
  });

  it("remet le cumul du mois à zéro au premier jour du mois comptable", () => {
    const resultat = calculerJours([compteur("PRESENTS", "PRESENT")], jours, "2026-11-16", new Map(), { codes: { evenements: [], droits: [] }, premierJourMois: 17 });
    assert.deepEqual(resultat.map((j) => [j.valeurs[0].debutCumul, valeur(j.valeurs[0].cumul)]), [["2026-10-17", "sans_donnee"], ["2026-11-17", 1], ["2026-11-17", 2]]);
  });

  it("remet le cumul à zéro au début de la semaine", () => {
    const resultat = calculerJours([compteur("PRESENTS", "PRESENT", "SEMAINE")], jours, "2026-11-15");
    assert.deepEqual(resultat.map((j) => valeur(j.valeurs[0].cumul)), [0, 1, 2, 3]);
  });

  it("ne compte pas une variation inconnue, sans inventer 0", () => {
    const [, , mercredi] = calculerJours([compteur("DUREE", "DUREE_TRAVAILLEE_MIN")], jours, "2026-11-16");
    assert.equal(valeur(mercredi.valeurs[0].variation), "DONNEE_MANQUANTE");
    assert.equal(valeur(mercredi.valeurs[0].cumul), 1110);
    const [premier] = calculerJours([compteur("DUREE", "DUREE_TRAVAILLEE_MIN")], jours, "2026-11-01");
    assert.equal(valeur(premier.valeurs[0].cumul), "sans_donnee");
  });

  it("un jour où le compteur ne s'applique pas n'est ni calculé ni cumulé", () => {
    const contexte = { codes: { evenements: [], droits: [] }, estApplique: (id: string, date: string) => id === "RETARD" && date !== "2026-11-17" };
    const resultat = calculerJours([compteur("RETARD", "RETARD_MIN")], jours, "2026-11-16", new Map(), contexte);
    assert.deepEqual(resultat.map((j) => [valeur(j.valeurs[0].variation), valeur(j.valeurs[0].cumul)]), [[10, 10], ["non_applique", 10], [60, 70]]);
  });

  it("part du droit aux congés sur sa période", () => {
    const contexte = {
      codes: { evenements: ["CP"], droits: ["CP"] },
      droitAu: (code: string, date: string) => (code === "CP" && date >= "2026-11-10" ? { debut: "2026-11-10", acquis: 18 } : null),
    };
    const resultat = calculerJours([compteur("SOLDE", "-NB_ABSENCES", "ANNEE", "CP")], jours, "2026-11-09", new Map(), contexte);
    assert.equal(valeur(resultat[0].valeurs[0].cumul), "sans_droit");
    assert.equal(valeur(resultat.at(-1)!.valeurs[0].cumul), 18);
    assert.equal(resultat.at(-1)!.valeurs[0].debutCumul, "2026-11-10");
  });

  it("sait franchir un seuil de la semaine (travaillé du lundi à la veille)", () => {
    // Au-delà de 1 000 minutes dans la semaine : 590 + 520 = 1 110, soit 110 le mardi.
    const resultat = calculerJours([compteur("SEUIL", "MAX(TRAVAILLE_SEMAINE_AVANT_MIN + DUREE_TRAVAILLEE_MIN - 1000, 0) - MAX(TRAVAILLE_SEMAINE_AVANT_MIN - 1000, 0)", "SEMAINE")], jours, "2026-11-16");
    assert.deepEqual(resultat.slice(0, 2).map((j) => [valeur(j.valeurs[0].variation), valeur(j.valeurs[0].cumul)]), [[0, 0], [110, 110]]);
  });

  it("donne le débit / crédit de la veille", () => {
    // Lundi : arrivée 08:10, sans plages 590 validées pour 480 prévues (+110) ; mardi : 520 (+40).
    const resultat = calculerJours([compteur("VEILLE", "DEBIT_CREDIT_VEILLE_MIN")], jours, "2026-11-17");
    assert.deepEqual(resultat.map((j) => valeur(j.valeurs[0].variation)), [110, 40]);
  });

  it("signale une formule fausse sur V et C, et réutilise les formules compilées", () => {
    const cache: CacheFormules = new Map();
    const [jourCalcule] = calculerJours([compteur("FAUX", "INCONNUE + 1")], jours, "2026-11-18", cache);
    assert.equal(valeur(jourCalcule.valeurs[0].cumul), "VARIABLE_INCONNUE");
    calculerJours([compteur("FAUX", "INCONNUE + 1")], jours, "2026-11-18", cache);
    assert.equal(cache.size, 1);
  });

  it("charge depuis le plus ancien début de cumul", () => {
    assert.equal(debutDuChargement([compteur("A", "1", "SEMAINE")], "2026-12-03", 366), "2026-11-29");
    assert.equal(debutDuChargement([compteur("A", "1", "ANNEE")], "2026-12-03", 366), "2025-12-31");
    assert.equal(debutDuChargement([compteur("A", "1", "MOIS", "CP")], "2026-12-03", 366), "2025-12-01");
    assert.equal(debutDuChargement([compteur("A", "1", "MOIS")], "2026-12-03", 366, 26), "2026-11-25");
  });
});
