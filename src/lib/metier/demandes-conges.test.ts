import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtapeCircuit } from "./circuits.ts";
import { comptesAPrevenir, premiereEtape, suiteDeLaDecision, suivreEtapes, type Contexte, type Validateur } from "./demandes-conges.ts";

const etape = (signataire: EtapeCircuit["signataire"], estObligatoire = true, compteId: string | null = null): EtapeCircuit => ({ signataire, compteId, estObligatoire });
const CIRCUIT = [etape("n1"), etape("n2"), etape("rh")];
const contexte: Contexte = { signataires: { n1: "salma", n2: "omar" }, comptesActifs: new Set(["salma", "omar", "nadia"]) };
const sansResponsable: Contexte = { ...contexte, signataires: { n1: null, n2: null } };
const compte = (id: string, autres: Partial<Validateur> = {}): Validateur => ({ id, estSuperAdmin: false, estRh: false, remplaces: [], ...autres });
const RH = compte("nadia", { estRh: true });
const attente = (niveau: number) => ({ statut: "en_attente" as const, niveau });

describe("comptes à prévenir", () => {
  const remplacements = [{ titulaireId: "salma", remplacantId: "omar" }, { titulaireId: "nadia", remplacantId: "salma" }];

  it("prévient le titulaire et son remplaçant, personne d'autre", () => {
    assert.deepEqual(comptesAPrevenir({ signataire: "n1", par: "compte", compteId: "salma" }, ["nadia"], remplacements), ["salma", "omar"]);
    assert.deepEqual(comptesAPrevenir({ signataire: "n2", par: "compte", compteId: "omar" }, ["nadia"], remplacements), ["omar"]);
  });

  it("prévient la RH et ses remplaçants, une seule fois chacun, y compris sans titulaire", () => {
    assert.deepEqual(comptesAPrevenir({ signataire: "rh", par: "rh" }, ["nadia", "salma"], remplacements), ["nadia", "salma", "omar"]);
    assert.deepEqual(comptesAPrevenir({ signataire: "n1", par: "passee" }, ["nadia"], []), ["nadia"]);
  });
});

describe("suite d'une décision", () => {
  it("passe du N+1 au N+2, puis à la RH, puis devient validée", () => {
    assert.deepEqual(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("salma")), { ok: true, statut: "en_attente", niveau: 2, estFinale: false, pour: null });
    assert.deepEqual(suiteDeLaDecision(attente(2), CIRCUIT, "validee", contexte, compte("omar")), { ok: true, statut: "en_attente", niveau: 3, estFinale: false, pour: null });
    assert.deepEqual(suiteDeLaDecision(attente(3), CIRCUIT, "validee", contexte, RH), { ok: true, statut: "validee", niveau: 3, estFinale: true, pour: null });
  });

  it("s'arrête au refus", () => {
    assert.deepEqual(suiteDeLaDecision(attente(2), CIRCUIT, "refusee", contexte, compte("omar")), { ok: true, statut: "refusee", niveau: 2, estFinale: false, pour: null });
  });

  it("refuse de signer avant ou à la place d'un autre", () => {
    for (const [niveau, validateur] of [[1, compte("omar")], [1, RH], [2, compte("salma")], [3, compte("salma")]] as const) {
      assert.deepEqual(suiteDeLaDecision(attente(niveau), CIRCUIT, "validee", contexte, validateur), { ok: false, erreur: "etape_interdite" });
    }
  });

  it("refuse une demande déjà traitée", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "validee", niveau: 3 }, CIRCUIT, "validee", contexte, RH), { ok: false, erreur: "deja_traitee" });
    assert.deepEqual(suiteDeLaDecision({ statut: "refusee", niveau: 1 }, CIRCUIT, "validee", contexte, compte("salma")), { ok: false, erreur: "deja_traitee" });
  });

  it("laisse le super administrateur signer toute étape", () => {
    assert.equal(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("chef", { estSuperAdmin: true, estRh: true })).ok, true);
  });

  it("passe les étapes facultatives sans titulaire et donne les obligatoires à la RH", () => {
    const circuit = [etape("n1"), etape("n2", false), etape("compte", true, "parti")];
    const sansN2: Contexte = { ...contexte, signataires: { n1: "salma", n2: null } };
    assert.deepEqual(suiteDeLaDecision(attente(1), circuit, "validee", sansN2, compte("salma")), { ok: true, statut: "en_attente", niveau: 3, estFinale: false, pour: null });
    assert.equal(suiteDeLaDecision(attente(3), circuit, "validee", sansN2, RH).ok, true);
  });

  it("valide la demande si toutes les étapes restantes sont passées", () => {
    const suite = suiteDeLaDecision(attente(1), [etape("n1"), etape("n2", false)], "validee", { ...contexte, signataires: { n1: "salma", n2: null } }, compte("salma"));
    assert.equal(suite.ok && suite.estFinale, true);
  });
});

describe("remplaçant", () => {
  const karim = compte("karim", { remplaces: [{ id: "salma", nom: "Salma", estRh: false }] });

  it("signe pour la personne remplacée, qui peut toujours signer elle-même", () => {
    const suite = suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, karim);
    assert.equal(suite.ok && suite.pour, "Salma");
    assert.equal(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("salma")).ok, true);
  });

  it("ne reçoit que les étapes de la personne remplacée", () => {
    assert.equal(suiteDeLaDecision(attente(2), CIRCUIT, "validee", contexte, karim).ok, false);
    assert.equal(suiteDeLaDecision(attente(3), CIRCUIT, "validee", contexte, karim).ok, false);
  });

  it("signe pour la RH s'il remplace quelqu'un de la RH", () => {
    const suite = suiteDeLaDecision(attente(3), CIRCUIT, "validee", contexte, compte("karim", { remplaces: [{ id: "nadia", nom: "Nadia", estRh: true }] }));
    assert.equal(suite.ok && suite.pour, "Nadia");
  });
});

describe("première étape d'une demande", () => {
  it("est la première qui a un signataire", () => {
    assert.equal(premiereEtape(CIRCUIT, contexte), 1);
    assert.equal(premiereEtape([etape("n1", false), etape("rh")], sansResponsable), 2);
  });

  it("reste la dernière, signée par la RH, si toutes seraient passées", () => {
    const circuit = [etape("n1", false), etape("n2", false)];
    assert.equal(premiereEtape(circuit, sansResponsable), 2);
    assert.deepEqual(suiteDeLaDecision(attente(2), circuit, "validee", sansResponsable, RH), { ok: true, statut: "validee", niveau: 2, estFinale: true, pour: null });
    assert.equal(suiteDeLaDecision(attente(2), circuit, "validee", sansResponsable, compte("salma")).ok, false);
  });
});

describe("suivi d'une demande", () => {
  const accord = { niveau: 1, estAccord: true, nom: "Salma", pour: null, motif: null };

  it("montre les décisions, l'étape en cours et les suivantes", () => {
    assert.deepEqual(suivreEtapes(attente(2), CIRCUIT, [accord], contexte), [
      { ordre: 1, signataire: "n1", etat: "accordee", decision: accord },
      { ordre: 2, signataire: "n2", etat: "en_cours", compteId: "omar" },
      { ordre: 3, signataire: "rh", etat: "a_venir", compteId: null },
    ]);
  });

  it("ne montre rien après un refus et marque les étapes passées", () => {
    const refus = { niveau: 2, estAccord: false, nom: "RH", pour: null, motif: "Effectif" };
    assert.deepEqual(
      suivreEtapes({ statut: "refusee", niveau: 2 }, [etape("n1", false), etape("rh"), etape("n2")], [refus], sansResponsable).map(({ etat }) => etat),
      ["passee", "refusee"],
    );
  });

  it("suit le responsable actuel de l'unité", () => {
    const [premiere] = suivreEtapes(attente(1), CIRCUIT, [], { ...contexte, signataires: { n1: "nadia", n2: "omar" } });
    assert.equal(premiere.etat === "en_cours" && premiere.compteId, "nadia");
  });
});
