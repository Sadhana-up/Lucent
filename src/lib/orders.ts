export const MAX_QUANTITY_PER_PRODUCT = 10;

export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
] as const;

export const FULFILLMENT_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const PAYMENT_STATUSES = ["UNPAID", "PAID", "FAILED", "REFUNDED"] as const;

export function isValidOrderStatus(status: string): boolean {
  return (ORDER_STATUSES as readonly string[]).includes(status);
}

/**
 * Parent order status is an aggregate of its per-seller fulfilments.
 * Return/refund states are order-level and take precedence while active.
 */
export function deriveParentOrderStatus(
  fulfillmentStatuses: string[],
  previousStatus: string,
  refundStatus: string,
): string {
  if (refundStatus === "REFUNDED" || previousStatus === "REFUNDED") return "REFUNDED";
  if (previousStatus === "RETURN_REQUESTED") return "RETURN_REQUESTED";
  if (previousStatus === "RETURNED") return "RETURNED";

  const active = fulfillmentStatuses.filter((status) => status !== "CANCELLED");

  if (fulfillmentStatuses.length > 0 && active.length === 0) return "CANCELLED";
  if (active.length === 0) {
    return previousStatus === "CANCELLED" ? "CANCELLED" : previousStatus;
  }
  if (active.every((status) => status === "DELIVERED")) return "DELIVERED";
  if (active.some((status) => status === "SHIPPED")) return "SHIPPED";
  if (active.some((status) => status === "PROCESSING")) return "PROCESSING";
  if (active.some((status) => status === "CONFIRMED")) return "CONFIRMED";
  return "PENDING";
}

export function canFulfillmentBeCancelled(status: string): boolean {
  return CANCELLABLE_STATUSES.has(status);
}

export function canBuyerCancelOrder(fulfillmentStatuses: string[]): boolean {
  return (
    fulfillmentStatuses.length > 0 &&
    fulfillmentStatuses.every((status) => canFulfillmentBeCancelled(status))
  );
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};

export const REFUND_STATUS_LABELS: Record<string, string> = {
  NONE: "Not requested",
  REQUESTED: "Refund requested",
  APPROVED: "Refund approved",
  PROCESSING: "Refund processing",
  REFUNDED: "Refunded",
  REJECTED: "Refund rejected",
};

const CANCELLABLE_STATUSES = new Set(["PENDING", "CONFIRMED", "PROCESSING"]);

export function canCancelOrder(order: {
  status: string;
  paymentStatus: string;
}): boolean {
  return CANCELLABLE_STATUSES.has(order.status);
}

export function canRequestReturn(order: { status: string }): boolean {
  return order.status === "DELIVERED";
}

export function canRequestRefund(order: {
  status: string;
  paymentStatus: string;
  refundStatus: string;
}): boolean {
  return (
    order.paymentStatus === "PAID" &&
    order.refundStatus === "NONE" &&
    order.status !== "CANCELLED" &&
    order.status !== "REFUNDED"
  );
}

export function isTerminalOrderStatus(status: string): boolean {
  return ["CANCELLED", "REFUNDED"].includes(status);
}

export const SELLER_STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  RETURN_REQUESTED: ["RETURNED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export const REFUND_STATUSES = [
  "NONE",
  "REQUESTED",
  "APPROVED",
  "PROCESSING",
  "REFUNDED",
  "REJECTED",
];

export function canSellerSetStatus(current: string, next: string): boolean {
  return (SELLER_STATUS_TRANSITIONS[current] ?? []).includes(next);
}

export function canSellerReviewRefund(refundStatus: string): boolean {
  return refundStatus === "REQUESTED";
}

export function canSellerMarkRefunded(refundStatus: string): boolean {
  return refundStatus === "APPROVED" || refundStatus === "PROCESSING";
}

export type SellerOrderItem = {
  id: string;
  quantity: number;
  price: number;
  titleSnapshot: string;
  priceSnapshot: number;
  imageSnapshot: string | null;
  product: {
    id: string;
    title: string;
    slug: string;
    images: { url: string }[];
  };
};

export type SellerOrder = {
  id: string;
  orderNumber: string;
  /** Seller-specific fulfilment status (not the parent order status). */
  status: string;
  orderStatus: string;
  paymentStatus: string;
  paymentProvider: string | null;
  subtotal: number;
  shippingFee: number;
  discount: number;
  currency: string;
  totalAmount: number;
  sellerSubtotal: number;
  shippingAddress: string;
  latitude: number | null;
  longitude: number | null;
  contactPhone: string;
  notes: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  fulfillmentId: string | null;
  cashCollectedAt: string | null;
  canMarkCashCollected: boolean;
  isMultiSeller: boolean;
  cancelledAt: string | null;
  cancelReason: string | null;
  refundStatus: string;
  refundReason: string | null;
  returnReason: string | null;
  refundAmount: number | null;
  refundRequestedAt: string | null;
  refundedAt: string | null;
  returnRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: { name: string };
  items: SellerOrderItem[];
};
