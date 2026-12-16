import test from "node:test";
import assert from "node:assert/strict";
import {
  formatSkinConcernLabel,
  formatSkinTypeLabel,
  getConcernSearchTerms,
  normalizeSkinConcern,
  normalizeSkinType,
  parseSkinConcerns,
  parseSkinTypeList,
  serializeSkinConcerns,
} from "../../src/lib/taxonomy";

test("normalizeSkinType maps aliases and ignores unknown", () => {
  assert.equal(normalizeSkinType("Oily"), "oily");
  assert.equal(normalizeSkinType("Combo"), "combination");
  assert.equal(normalizeSkinType("All Skin Types"), "all");
  assert.equal(normalizeSkinType("unknown"), "");
  assert.deepEqual(parseSkinTypeList("Oily, Sensitive / combo"), [
    "oily",
    "sensitive",
    "combination",
  ]);
  assert.equal(formatSkinTypeLabel("dry, sensitive"), "Dry · Sensitive");
});

test("skin concern helpers normalize legacy labels to canonical IDs", () => {
  assert.equal(normalizeSkinConcern("Acne & Breakouts"), "acne");
  assert.equal(normalizeSkinConcern("Dark Spots"), "hyperpigmentation");
  assert.equal(normalizeSkinConcern("Fine Lines & Wrinkles"), "aging");

  const parsed = parseSkinConcerns([
    "Acne & Breakouts",
    "hyperpigmentation",
    "Acne",
    "Barrier Repair",
  ]);
  assert.deepEqual(parsed, ["acne", "hyperpigmentation", "barrier"]);
  assert.equal(serializeSkinConcerns(parsed), "acne, hyperpigmentation, barrier");
  assert.equal(formatSkinConcernLabel("hyperpigmentation", true), "Dark Spots");
  assert.ok(getConcernSearchTerms("acne").includes("acne & breakouts"));
});
