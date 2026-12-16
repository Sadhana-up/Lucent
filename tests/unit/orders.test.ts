import test from "node:test";
import assert from "node:assert/strict";
import {
  canBuyerCancelOrder,
  canFulfillmentBeCancelled,
  canRequestRefund,
  canRequestReturn,
  canSellerMarkRefunded,
  canSellerReviewRefund,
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
  assert.equal(canSellerSetStatus("RETURN_REQUESTED", "RETURNED"), true);
  assert.equal(canSellerSetStatus("RETURNED", "REFUNDED"), true);
  assert.equal(canSellerSetStatus("RETURNED", "SHIPPED"), false);
});

test("return and refund eligibility guards enforce valid order states", () => {
  assert.equal(canRequestReturn({ status: "DELIVERED" }), true);
  assert.equal(canRequestReturn({ status: "SHIPPED" }), false);
  assert.equal(canRequestReturn({ status: "RETURN_REQUESTED" }), false);

  assert.equal(
    canRequestRefund({ status: "DELIVERED", paymentStatus: "PAID", refundStatus: "NONE" }),
    true,
  );
  assert.equal(
    canRequestRefund({ status: "DELIVERED", paymentStatus: "UNPAID", refundStatus: "NONE" }),
    false,
  );
  assert.equal(
    canRequestRefund({ status: "CANCELLED", paymentStatus: "PAID", refundStatus: "NONE" }),
    false,
  );

  assert.equal(canSellerReviewRefund("REQUESTED"), true);
  assert.equal(canSellerReviewRefund("NONE"), false);
  assert.equal(canSellerMarkRefunded("APPROVED"), true);
  assert.equal(canSellerMarkRefunded("PROCESSING"), true);
  assert.equal(canSellerMarkRefunded("REQUESTED"), false);
});
