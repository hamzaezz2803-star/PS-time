import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { schemaIdentifiantsAppareil } from "./identifiants-badgeuse.ts";

describe("schemaIdentifiantsAppareil", () => {
  it("garde le mot de passe enregistré quand le champ reste vide", () => {
    const lu = schemaIdentifiantsAppareil.parse({ identifiantAppareil: "admin", motDePasseAppareil: "" });
    assert.equal(lu.identifiantAppareil, "admin");
    assert.equal(lu.motDePasseAppareil, undefined);
  });

  it("ne touche pas au mot de passe (espaces compris) et vide l'identifiant effacé", () => {
    const lu = schemaIdentifiantsAppareil.parse({ identifiantAppareil: " ", motDePasseAppareil: " a b " });
    assert.equal(lu.identifiantAppareil, null);
    assert.equal(lu.motDePasseAppareil, " a b ");
  });

  it("refuse un identifiant avec un espace et un mot de passe de plus de 64 caractères", () => {
    const identifiant = schemaIdentifiantsAppareil.safeParse({ identifiantAppareil: "ad min", motDePasseAppareil: "" });
    assert.equal(identifiant.success, false);
    assert.deepEqual(identifiant.error?.issues.map((i) => i.path[0]), ["identifiantAppareil"]);
    const motDePasse = schemaIdentifiantsAppareil.safeParse({ identifiantAppareil: "admin", motDePasseAppareil: "x".repeat(65) });
    assert.deepEqual(motDePasse.error?.issues.map((i) => i.path[0]), ["motDePasseAppareil"]);
  });
});
