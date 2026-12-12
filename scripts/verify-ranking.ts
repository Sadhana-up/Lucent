import assert from "node:assert";
import { rankProductIds } from "../src/lib/recommendations";

// Self-check for the shop-page ranker: onboarding keyword matches come first,
// no-profile users still get every product back in random order.

const catalog = [
  { id: "oily-acne", title: "Oil Control Serum", skinType: "Oily", skinConcerns: "acne, blackheads", ingredients: null },
  { id: "dry-cream", title: "Barrier Cream", skinType: "Dry", skinConcerns: "hydration", ingredients: null },
  { id: "plain", title: "Daily Cleanser", skinType: null, skinConcerns: null, ingredients: null },
];

// 1. Keywords from onboarding push matching products above the rest.
const matched = rankProductIds(catalog, { skinType: "Oily", skinConcerns: "Acne" });
assert.equal(matched[0], "oily-acne", "keyword match should rank first");
assert.deepEqual([...matched].sort(), catalog.map((p) => p.id).sort(), "no products lost");

// 2. No profile → shuffle, but never drop or duplicate.
const shuffled = rankProductIds(catalog, null);
assert.deepEqual([...shuffled].sort(), catalog.map((p) => p.id).sort(), "shuffle keeps all products");

// 3. Empty catalog is safe.
assert.deepEqual(rankProductIds([], { skinType: "Dry" }), []);

console.log("[PASS] shop ranking: keyword match, shuffle fallback, edge cases");
