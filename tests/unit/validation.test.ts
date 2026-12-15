import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidProductImageUrl,
  parseInteger,
  parsePagination,
  parsePrice,
  parseQuantity,
  parseStockQuantity,
} from "../../src/lib/utils";
import {
  ProductValidationError,
  validateProductWrite,
} from "../../src/lib/product-validation";

test("parseInteger is strict about malformed values and bounds", () => {
  assert.equal(parseInteger("42"), 42);
  assert.equal(parseInteger(7), 7);
  assert.equal(parseInteger("1.5"), null);
  assert.equal(parseInteger("abc"), null);
  assert.equal(parseInteger(""), null);
  assert.equal(parseInteger("NaN"), null);
  assert.equal(parseInteger(Infinity), null);
  assert.equal(parseInteger(true), null);
  assert.equal(parseInteger("0", { min: 1 }), null);
  assert.equal(parseInteger("101", { max: 100 }), null);
});

test("parseQuantity rejects decimals, zero and out-of-range quantities", () => {
  assert.equal(parseQuantity(3), 3);
  assert.equal(parseQuantity("3"), 3);
  assert.equal(parseQuantity("0"), null);
  assert.equal(parseQuantity("-1"), null);
  assert.equal(parseQuantity("2.5"), null);
  assert.equal(parseQuantity("NaN"), null);
  assert.equal(parseQuantity(21), null);
  assert.equal(parseQuantity(null), null);
});

test("parseStockQuantity enforces non-negative integers", () => {
  assert.equal(parseStockQuantity(0), 0);
  assert.equal(parseStockQuantity("12"), 12);
  assert.equal(parseStockQuantity("-1"), null);
  assert.equal(parseStockQuantity("1.2"), null);
});

test("parsePagination defaults, clamps max, and rejects malformed values", () => {
  assert.deepEqual(parsePagination(new URLSearchParams()), { page: 1, limit: 20, skip: 0 });
  assert.deepEqual(parsePagination(new URLSearchParams("page=3&limit=10")), {
    page: 3,
    limit: 10,
    skip: 20,
  });
  assert.deepEqual(parsePagination(new URLSearchParams("limit=999"), { maxLimit: 100 }), {
    page: 1,
    limit: 100,
    skip: 0,
  });
  assert.equal(parsePagination(new URLSearchParams("page=abc")), null);
  assert.equal(parsePagination(new URLSearchParams("page=0")), null);
  assert.equal(parsePagination(new URLSearchParams("page=1.5")), null);
  assert.equal(parsePagination(new URLSearchParams("limit=-5")), null);
  assert.equal(parsePagination(new URLSearchParams("limit=NaN")), null);
});

test("parsePrice validates positive finite prices", () => {
  assert.equal(parsePrice("199.99"), 199.99);
  assert.equal(parsePrice(250), 250);
  assert.equal(parsePrice("0"), null);
  assert.equal(parsePrice("-1"), null);
  assert.equal(parsePrice("Infinity"), null);
  assert.equal(parsePrice("abc"), null);
  assert.equal(parsePrice(10_000_001), null);
});

test("product image URLs must come from uploads or bundled seed assets", () => {
  assert.equal(isValidProductImageUrl(`/uploads/${"a".repeat(32)}.webp`), true);
  assert.equal(isValidProductImageUrl("/seed/products/serum-1.jpg"), true);
  assert.equal(isValidProductImageUrl("https://evil.example/x.jpg"), false);
  assert.equal(isValidProductImageUrl("/uploads/../../secret.webp"), false);
  assert.equal(isValidProductImageUrl("/seed/../secret.jpg"), false);
  assert.equal(isValidProductImageUrl("javascript:alert(1)"), false);
  assert.equal(isValidProductImageUrl(""), false);
});

test("product create validation enforces status, price, stock and images", () => {
  const valid = validateProductWrite({
    title: "Glow Serum",
    description: "A serum",
    price: "1200",
    discountPrice: "999",
    stock: "5",
    status: "DRAFT",
    images: [`/uploads/${"b".repeat(32)}.webp`],
  });
  assert.equal(valid.price, 1200);
  assert.equal(valid.discountPrice, 999);
  assert.equal(valid.stock, 5);
  assert.equal(valid.status, "DRAFT");
  assert.equal(valid.images?.length, 1);

  assert.throws(
    () =>
      validateProductWrite({
        title: "X",
        description: "Y",
        price: 100,
        status: "ARCHIVED",
      }),
    ProductValidationError,
  );
  assert.throws(
    () =>
      validateProductWrite({
        title: "X",
        description: "Y",
        price: 100,
        discountPrice: 120,
      }),
    ProductValidationError,
  );
  assert.throws(
    () =>
      validateProductWrite({
        title: "X",
        description: "Y",
        price: 100,
        stock: "1.5",
      }),
    ProductValidationError,
  );
  assert.throws(
    () =>
      validateProductWrite({
        title: "X",
        description: "Y",
        price: 100,
        images: ["https://evil.example/image.jpg"],
      }),
    ProductValidationError,
  );
  assert.throws(
    () =>
      validateProductWrite({
        title: "X",
        description: "Y",
        price: 100,
        images: Array.from({ length: 6 }, () => "/seed/products/a-1.jpg"),
      }),
    ProductValidationError,
  );
});

test("product update validation preserves omitted fields and rejects invalid changes", () => {
  const existing = {
    title: "Existing",
    description: "Existing desc",
    price: 500,
    discountPrice: null,
    stock: 4,
    categoryId: "cat-1",
    skinType: "oily",
    skinConcerns: "Acne",
    ingredients: null,
    usageInstructions: null,
    status: "ACTIVE",
  };
  const updated = validateProductWrite({ stock: 9 }, existing);
  assert.equal(updated.title, "Existing");
  assert.equal(updated.price, 500);
  assert.equal(updated.stock, 9);
  assert.equal(updated.categoryId, "cat-1");
  assert.equal(updated.images, undefined);

  assert.throws(
    () => validateProductWrite({ status: "BOGUS" }, existing),
    ProductValidationError,
  );
  assert.throws(
    () => validateProductWrite({ price: -10 }, existing),
    ProductValidationError,
  );
});
