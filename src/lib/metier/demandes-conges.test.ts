import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtapeCircuit } from "./circuits.ts";
import { AUCUN_SIGNATAIRE } from "./hierarchie.ts";
import { comptesAPrevenir, premiereEtape, suiteDeLaDecision, suivreEtapes, type Contexte, type Validateur } from "./demandes-conges.ts";

const etape = (signataire: EtapeCircuit["signataire"], estObligatoire = true, compteId: string | null = null): EtapeCircuit => ({ signataire, compteId, estObligatoire });
/** N+1, N+2... donnés dans l'ordre, les autres niveaux vides. */
const sig = (...comptes: (string | null)[]) => AUCUN_SIGNATAIRE.map((vide, rang) => comptes[rang] ?? vide);
const CIRCUIT = [etape("n1"), etape("n2"), etape("n3")];
const contexte: Contexte = { signataires: sig("salma", "omar", "nadia"), comptesActifs: new Set(["salma", "omar", "nadia"]) };
const sansResponsable: Contexte = { ...contexte, signataires: AUCUN_SIGNATAIRE };
const compte = (id: string, autres: Partial<Validateur> = {}): Validateur => ({ id, estSuperAdmin: false, remplaces: [], ...autres });
// Nadia est le N+3 ; ADMIN, un super administrateur.
const N3 = compte("nadia");
const ADMIN = compte("chef", { estSuperAdmin: true });
const attente = (niveau: number) => ({ statut: "en_attente" as const, niveau });

describe("comptes à prévenir", () => {
  const remplacements = [{ titulaireId: "salma", remplacantId: "omar" }, { titulaireId: "nadia", remplacantId: "salma" }];

  it("prévient le titulaire et son remplaçant, personne d'autre", () => {
    assert.deepEqual(comptesAPrevenir({ signataire: "n1", par: "compte", compteId: "salma" }, ["nadia"], remplacements), ["salma", "omar"]);
    assert.deepEqual(comptesAPrevenir({ signataire: "n2", par: "compte", compteId: "omar" }, ["nadia"], remplacements), ["omar"]);
  });

  it("prévient les super administrateurs et leurs remplaçants, une seule fois chacun, y compris sans titulaire", () => {
    assert.deepEqual(comptesAPrevenir({ signataire: "n3", par: "admin" }, ["nadia", "salma"], remplacements), ["nadia", "salma", "omar"]);
    assert.deepEqual(comptesAPrevenir({ signataire: "n1", par: "passee" }, ["nadia"], []), ["nadia"]);
  });
});

describe("suite d'une décision", () => {
  it("passe du N+1 au N+2, puis au N+3, puis devient validée", () => {
    assert.deepEqual(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("salma")), { ok: true, statut: "en_attente", niveau: 2, estFinale: false, pour: null });
    assert.deepEqual(suiteDeLaDecision(attente(2), CIRCUIT, "validee", contexte, compte("omar")), { ok: true, statut: "en_attente", niveau: 3, estFinale: false, pour: null });
    assert.deepEqual(suiteDeLaDecision(attente(3), CIRCUIT, "validee", contexte, N3), { ok: true, statut: "validee", niveau: 3, estFinale: true, pour: null });
  });

  it("s'arrête au refus", () => {
    assert.deepEqual(suiteDeLaDecision(attente(2), CIRCUIT, "refusee", contexte, compte("omar")), { ok: true, statut: "refusee", niveau: 2, estFinale: false, pour: null });
  });

  it("refuse de signer avant ou à la place d'un autre", () => {
    for (const [niveau, validateur] of [[1, compte("omar")], [1, N3], [2, compte("salma")], [3, compte("salma")]] as const) {
      assert.deepEqual(suiteDeLaDecision(attente(niveau), CIRCUIT, "validee", contexte, validateur), { ok: false, erreur: "etape_interdite" });
    }
  });

  it("refuse une demande déjà traitée", () => {
    assert.deepEqual(suiteDeLaDecision({ statut: "validee", niveau: 3 }, CIRCUIT, "validee", contexte, N3), { ok: false, erreur: "deja_traitee" });
    assert.deepEqual(suiteDeLaDecision({ statut: "refusee", niveau: 1 }, CIRCUIT, "validee", contexte, compte("salma")), { ok: false, erreur: "deja_traitee" });
  });

  it("ne laisse le super administrateur signer que ses étapes et celles sans titulaire", () => {
    assert.deepEqual(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, ADMIN), { ok: false, erreur: "etape_interdite" });
    assert.equal(suiteDeLaDecision(attente(1), CIRCUIT, "validee", sansResponsable, ADMIN).ok, true);
    assert.equal(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("salma", { estSuperAdmin: true })).ok, true);
  });

  it("passe les étapes facultatives sans titulaire et donne les obligatoires aux super administrateurs", () => {
    const circuit = [etape("n1"), etape("n2", false), etape("compte", true, "parti")];
    const sansN2: Contexte = { ...contexte, signataires: sig("salma") };
    assert.deepEqual(suiteDeLaDecision(attente(1), circuit, "validee", sansN2, compte("salma")), { ok: true, statut: "en_attente", niveau: 3, estFinale: false, pour: null });
    assert.equal(suiteDeLaDecision(attente(3), circuit, "validee", sansN2, N3).ok, false);
    assert.equal(suiteDeLaDecision(attente(3), circuit, "validee", sansN2, ADMIN).ok, true);
  });

  it("valide la demande si toutes les étapes restantes sont passées", () => {
    const suite = suiteDeLaDecision(attente(1), [etape("n1"), etape("n2", false)], "validee", { ...contexte, signataires: sig("salma") }, compte("salma"));
    assert.equal(suite.ok && suite.estFinale, true);
  });
});

describe("remplaçant", () => {
  const karim = compte("karim", { remplaces: [{ id: "salma", nom: "Salma", estSuperAdmin: false }] });

  it("signe pour la personne remplacée, qui peut toujours signer elle-même", () => {
    const suite = suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, karim);
    assert.equal(suite.ok && suite.pour, "Salma");
    assert.equal(suiteDeLaDecision(attente(1), CIRCUIT, "validee", contexte, compte("salma")).ok, true);
  });

  it("ne reçoit que les étapes de la personne remplacée", () => {
    assert.equal(suiteDeLaDecision(attente(2), CIRCUIT, "validee", contexte, karim).ok, false);
    assert.equal(suiteDeLaDecision(attente(3), CIRCUIT, "validee", contexte, karim).ok, false);
  });

  it("signe pour un super administrateur qu'il remplace, une étape sans titulaire", () => {
    const suite = suiteDeLaDecision(attente(3), CIRCUIT, "validee", sansResponsable, compte("karim", { remplaces: [{ id: "chef", nom: "Nadia", estSuperAdmin: true }] }));
    assert.equal(suite.ok && suite.pour, "Nadia");
  });
});

describe("première étape d'une demande", () => {
  it("est la première qui a un signataire", () => {
    assert.equal(premiereEtape(CIRCUIT, contexte), 1);
    assert.equal(premiereEtape([etape("n1", false), etape("n3")], sansResponsable), 2);
  });

  it("reste la dernière, signée par un super administrateur, si toutes seraient passées", () => {
    const circuit = [etape("n1", false), etape("n2", false)];
    assert.equal(premiereEtape(circuit, sansResponsable), 2);
    assert.deepEqual(suiteDeLaDecision(attente(2), circuit, "validee", sansResponsable, ADMIN), { ok: true, statut: "validee", niveau: 2, estFinale: true, pour: null });
    assert.equal(suiteDeLaDecision(attente(2), circuit, "validee", sansResponsable, compte("salma")).ok, false);
  });
});

describe("suivi d'une demande", () => {
  const accord = { niveau: 1, estAccord: true, nom: "Salma", pour: null, motif: null };

  it("montre les décisions, l'étape en cours et les suivantes", () => {
    assert.deepEqual(suivreEtapes(attente(2), CIRCUIT, [accord], contexte), [
      { ordre: 1, signataire: "n1", etat: "accordee", decision: accord },
      { ordre: 2, signataire: "n2", etat: "en_cours", compteId: "omar" },
      { ordre: 3, signataire: "n3", etat: "a_venir", compteId: "nadia" },
    ]);
  });

  it("ne montre rien après un refus et marque les étapes passées", () => {
    const refus = { niveau: 2, estAccord: false, nom: "Nadia", pour: null, motif: "Effectif" };
    assert.deepEqual(
      suivreEtapes({ statut: "refusee", niveau: 2 }, [etape("n1", false), etape("n3"), etape("n2")], [refus], sansResponsable).map(({ etat }) => etat),
      ["passee", "refusee"],
    );
  });

  it("suit le responsable actuel de l'unité", () => {
    const [premiere] = suivreEtapes(attente(1), CIRCUIT, [], { ...contexte, signataires: sig("nadia", "omar") });
    assert.equal(premiere.etat === "en_cours" && premiere.compteId, "nadia");
  });
});
