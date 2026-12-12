import test from "node:test";
import assert from "node:assert/strict";
import {
  canBuyerCancelOrder,
  canFulfillmentBeCancelled,
  canSellerSetStatus,
  deriveParentOrderStatus,
} from "../../src/lib/orders";

test("parent status is derived from seller fulfilments", () => {
  assert.equal(deriveParentOrderStatus(["PENDING"], "PENDING", "NONE"), "PENDING");
  assert.equal(deriveParentOrderStatus(["CONFIRMED", "PENDING"], "PENDING", "NONE"), "CONFIRMED");
  assert.equal(deriveParentOrderStatus(["PROCESSING", "SHIPPED"], "PENDING", "NONE"), "SHIPPED");
  assert.equal(deriveParentOrderStatus(["DELIVERED", "SHIPPED"], "PENDING", "NONE"), "SHIPPED");
  assert.equal(deriveParentOrderStatus(["DELIVERED", "DELIVERED"], "PENDING", "NONE"), "DELIVERED");
  assert.equal(deriveParentOrderStatus(["DELIVERED", "CANCELLED"], "PENDING", "NONE"), "DELIVERED");
  assert.equal(deriveParentOrderStatus(["CANCELLED", "CANCELLED"], "PENDING", "NONE"), "CANCELLED");
});

test("return and refund states take precedence over fulfilment aggregation", () => {
  assert.equal(deriveParentOrderStatus(["DELIVERED"], "RETURN_REQUESTED", "REQUESTED"), "RETURN_REQUESTED");
  assert.equal(deriveParentOrderStatus(["DELIVERED"], "RETURNED", "APPROVED"), "RETURNED");
  assert.equal(deriveParentOrderStatus(["DELIVERED"], "DELIVERED", "REFUNDED"), "REFUNDED");
});

test("buyer can cancel only before any shipment is dispatched", () => {
  assert.equal(canBuyerCancelOrder([]), false);
  assert.equal(canBuyerCancelOrder(["PENDING", "CONFIRMED"]), true);
  assert.equal(canBuyerCancelOrder(["PROCESSING"]), true);
  assert.equal(canBuyerCancelOrder(["PENDING", "SHIPPED"]), false);
  assert.equal(canBuyerCancelOrder(["DELIVERED"]), false);
  assert.equal(canFulfillmentBeCancelled("SHIPPED"), false);
});

test("seller transitions are restricted", () => {
  assert.equal(canSellerSetStatus("PENDING", "CONFIRMED"), true);
  assert.equal(canSellerSetStatus("PENDING", "DELIVERED"), false);
  assert.equal(canSellerSetStatus("SHIPPED", "DELIVERED"), true);
  assert.equal(canSellerSetStatus("DELIVERED", "CANCELLED"), false);
});
