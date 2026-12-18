import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chiffrer, dechiffrer } from "./chiffrement.ts";

// Secrets d'essai fictifs.
const SECRET = "secret-de-test-0123456789-abcdefghijklmnop";
const AUTRE_SECRET = "autre-secret-0123456789-abcdefghijklmnopqrst";

describe("chiffrer et dechiffrer", () => {
  it("retrouve le texte d'origine", () => {
    assert.equal(dechiffrer(chiffrer("Abc!12345", SECRET), SECRET), "Abc!12345");
  });

  it("donne un chiffré différent à chaque fois, sans le texte en clair", () => {
    const premier = chiffrer("Abc!12345", SECRET);
    assert.notEqual(premier, chiffrer("Abc!12345", SECRET));
    assert.equal(premier.includes("Abc!12345"), false);
  });

  it("rend null avec un autre secret ou un texte abîmé, sans exception", () => {
    assert.equal(dechiffrer(chiffrer("Abc!12345", SECRET), AUTRE_SECRET), null);
    assert.equal(dechiffrer("abîmé", SECRET), null);
    assert.equal(dechiffrer("", SECRET), null);
  });
});
