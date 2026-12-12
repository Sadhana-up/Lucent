import test from "node:test";
import assert from "node:assert/strict";
import {
  hashOrderRequest,
  isValidIdempotencyKey,
  normalizeOrderRequest,
} from "../../src/lib/idempotency";

const base = {
  items: [
    { productId: "b", quantity: 2 },
    { productId: "a", quantity: 1 },
  ],
  shippingAddress: "  Kathmandu  ",
  contactPhone: "+977-9800000000",
  notes: " leave at gate ",
  paymentMethod: "cod",
  latitude: 27.7,
  longitude: 85.3,
};

test("idempotency hash is stable across item order and whitespace", () => {
  const first = hashOrderRequest(normalizeOrderRequest(base));
  const second = hashOrderRequest(
    normalizeOrderRequest({
      ...base,
      items: [...base.items].reverse(),
      shippingAddress: "Kathmandu",
      notes: "leave at gate",
    }),
  );
  assert.equal(first, second);
});

test("different payloads produce different hashes", () => {
  const first = hashOrderRequest(normalizeOrderRequest(base));
  const second = hashOrderRequest(
    normalizeOrderRequest({ ...base, items: [{ productId: "a", quantity: 2 }] }),
  );
  assert.notEqual(first, second);
});

test("idempotency keys are bounded and character-safe", () => {
  assert.equal(isValidIdempotencyKey("checkout_12345678"), true);
  assert.equal(isValidIdempotencyKey("short"), false);
  assert.equal(isValidIdempotencyKey("bad key with spaces"), false);
  assert.equal(isValidIdempotencyKey("x".repeat(129)), false);
});
