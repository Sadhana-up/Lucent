import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ORDER_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  canFulfillmentBeCancelled,
  canSellerSetStatus,
  deriveParentOrderStatus,
} from "@/lib/orders";
import {
  acquireIdempotencyKey,
  failIdempotencyKey,
  hashOrderRequest,
  normalizeOrderRequest,
} from "@/lib/idempotency";
import { releaseOrderStockTx } from "@/lib/inventory";
import {
  enqueueOrderCreatedEvents,
  enqueueOrderStatusEvent,
  processOutboxSafely,
} from "@/lib/outbox";

export const MAX_QUANTITY = 20;

export class OrderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

export const ORDER_INCLUDE = {
  customer: { select: { id: true, name: true, email: true, image: true } },
  items: {
    include: {
      product: {
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          seller: { select: { id: true, storeName: true, storeSlug: true, logo: true } },
        },
      },
    },
  },
  fulfillments: {
    include: {
      seller: { select: { id: true, storeName: true, storeSlug: true, logo: true } },
    },
    orderBy: { createdAt: "asc" },
  },
  events: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

type CreateOrderInput = {
  userId: string;
  items: { productId: string; quantity: number }[];
  shippingAddress: string;
  contactPhone: string;
  notes?: string | null;
  latitude: number | null;
  longitude: number | null;
  idempotencyKey: string;
};

export interface CreateOrderResult {
  order: OrderWithRelations;
  replay: boolean;
}

function getOrderInclude() {
  return ORDER_INCLUDE;
}

async function findOrderWithRelations(
  client: Prisma.TransactionClient | typeof prisma,
  orderId: string,
): Promise<OrderWithRelations | null> {
  return client.order.findUnique({
    where: { id: orderId },
    include: getOrderInclude(),
  });
}

/**
 * Create a COD order exactly once for an idempotent checkout attempt.
 * Prices and stock are always recomputed from the database.
 */
export async function createCodOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  if (!input.items.length) {
    throw new OrderError("Cart is empty", 400);
  }

  const merged = new Map<string, number>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) {
      throw new OrderError(`Quantity must be between 1 and ${MAX_QUANTITY}`, 400);
    }
    const next = (merged.get(item.productId) ?? 0) + item.quantity;
    if (next > MAX_QUANTITY) {
      throw new OrderError(`Quantity must be between 1 and ${MAX_QUANTITY}`, 400);
    }
    merged.set(item.productId, next);
  }
  const items = Array.from(merged, ([productId, quantity]) => ({ productId, quantity }));

  const requestHash = hashOrderRequest(
    normalizeOrderRequest({
      items,
      shippingAddress: input.shippingAddress,
      contactPhone: input.contactPhone,
      notes: input.notes,
      paymentMethod: "cod",
      latitude: input.latitude,
      longitude: input.longitude,
    }),
  );

  const claim = await acquireIdempotencyKey(input.userId, input.idempotencyKey, requestHash);

  if (claim.status === "conflict") {
    throw new OrderError(
      "This idempotency key was already used with a different checkout payload.",
      409,
      "IDEMPOTENCY_CONFLICT",
    );
  }

  if (claim.status === "in_progress") {
    throw new OrderError(
      "This checkout is already being processed. Please wait and retry.",
      409,
      "IDEMPOTENCY_IN_PROGRESS",
    );
  }

  if (claim.status === "replay") {
    const existing = await findOrderWithRelations(prisma, claim.orderId);
    if (!existing) {
      throw new OrderError("The original order could not be found.", 409, "ORDER_MISSING");
    }
    return { order: existing, replay: true };
  }

  try {
    const orderId = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: items.map((item) => item.productId) } },
        include: {
          seller: { select: { id: true, isVerified: true } },
          images: { where: { isPrimary: true }, take: 1 },
        },
      });
      const productById = new Map(products.map((product) => [product.id, product]));

      let subtotal = 0;
      const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      const sellerIds = new Set<string>();

      for (const item of items) {
        const product = productById.get(item.productId);
        if (!product) throw new OrderError(`Product not found: ${item.productId}`, 400);
        if (product.status !== "ACTIVE" || product.deletedAt) {
          throw new OrderError(`Product "${product.title}" is not available`, 400);
        }
        if (!product.seller.isVerified) {
          throw new OrderError(`Product "${product.title}" is not available`, 400);
        }

        // Atomic stock claim. The WHERE clause makes overselling impossible.
        const claimed = await tx.product.updateMany({
          where: { id: product.id, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (claimed.count !== 1) {
          throw new OrderError(`Insufficient stock for "${product.title}"`, 400);
        }

        const effectivePrice =
          product.discountPrice !== null && Number(product.discountPrice) > 0
            ? Number(product.discountPrice)
            : Number(product.price);

        subtotal += effectivePrice * item.quantity;
        sellerIds.add(product.sellerId);

        orderItems.push({
          product: { connect: { id: product.id } },
          quantity: item.quantity,
          price: effectivePrice,
          priceSnapshot: effectivePrice,
          titleSnapshot: product.title,
          imageSnapshot: product.images[0]?.url ?? null,
          sellerIdSnapshot: product.sellerId,
          stockReserved: true,
        });
      }

      const { randomBytes } = await import("crypto");
      const suffix = randomBytes(4).toString("hex").toUpperCase();
      const orderNumber = `LUC-${Date.now().toString().slice(-6)}-${suffix}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: input.userId,
          status: "PENDING",
          paymentProvider: "cod",
          paymentStatus: "UNPAID",
          subtotal,
          totalAmount: subtotal,
          shippingAddress: input.shippingAddress.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          contactPhone: input.contactPhone.trim(),
          notes: input.notes?.trim() || null,
          // COD orders never carry a payment-reservation expiry.
          reservationExpiresAt: null,
          items: { create: orderItems },
        },
      });

      const sellers = Array.from(sellerIds);
      await tx.orderFulfillment.createMany({
        data: sellers.map((sellerId) => ({
          orderId: order.id,
          sellerId,
          status: "PENDING",
        })),
        skipDuplicates: true,
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          actorId: input.userId,
          actorRole: "customer",
          event: "order_created",
          note: "COD order placed",
        },
      });

      await enqueueOrderCreatedEvents(tx, order.id, sellers);

      // The server-side cart is the source of truth once signed in.
      await tx.cart.deleteMany({ where: { userId: input.userId } });

      if (input.latitude !== null && input.longitude !== null) {
        await tx.user.update({
          where: { id: input.userId },
          data: {
            latitude: input.latitude,
            longitude: input.longitude,
            deliveryAddress: input.shippingAddress.trim(),
          },
        });
      }

      // Completion is committed atomically with the order. A crash can never
      // leave a completed key without an order (or vice versa).
      await tx.idempotencyKey.update({
        where: { id: claim.id },
        data: { status: "COMPLETED", orderId: order.id },
      });

      return order.id;
    });

    void processOutboxSafely();

    const order = await findOrderWithRelations(prisma, orderId);
    if (!order) throw new OrderError("Order was created but could not be loaded.", 500);

    return { order, replay: false };
  } catch (error) {
    await failIdempotencyKey(claim.id).catch((failure) => {
      console.error("[Idempotency] failed to mark checkout as failed", failure);
    });
    throw error;
  }
}

export async function syncParentOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<OrderWithRelations> {
  // Serialize parent-status derivation for this order. Without the lock two
  // sellers updating different shipments could each derive from stale rows.
  await tx.$queryRaw`SELECT "id" FROM "OrderFulfillment" WHERE "orderId" = ${orderId} FOR UPDATE`;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { fulfillments: { orderBy: { createdAt: "asc" } } },
  });
  if (!order) throw new OrderError("Order not found", 404);

  const statuses = order.fulfillments.map((fulfillment) => fulfillment.status);
  const status = deriveParentOrderStatus(statuses, order.status, order.refundStatus);
  const active = order.fulfillments.filter((fulfillment) => fulfillment.status !== "CANCELLED");

  const data: Prisma.OrderUpdateInput = { status };

  if (status === "CANCELLED") {
    data.cancelledAt = order.cancelledAt ?? new Date();
    if (!order.cancelReason) data.cancelReason = "All seller items were cancelled";
  }
  if (active.length > 0) {
    if (active.some((fulfillment) => fulfillment.status === "CONFIRMED") && !order.confirmedAt) {
      data.confirmedAt = new Date();
    }
    if (active.some((fulfillment) => fulfillment.status === "SHIPPED") && !order.shippedAt) {
      data.shippedAt = new Date();
    }
    if (
      active.length > 0 &&
      active.every((fulfillment) => fulfillment.status === "DELIVERED") &&
      !order.deliveredAt
    ) {
      data.deliveredAt = new Date();
    }
  }

  // Preserve the legacy order-level tracking fields for single-seller orders.
  if (order.fulfillments.length === 1) {
    const fulfillment = order.fulfillments[0];
    data.trackingNumber = fulfillment.trackingNumber;
    data.carrier = fulfillment.carrier;
  } else {
    data.trackingNumber = null;
    data.carrier = null;
  }

  await tx.order.update({ where: { id: orderId }, data });

  const updated = await findOrderWithRelations(tx, orderId);
  if (!updated) throw new OrderError("Order not found after update", 404);
  return updated;
}

export async function cancelOrder(input: {
  orderId: string;
  actorId: string;
  actorRole: string;
  reason?: string | null;
}): Promise<OrderWithRelations> {
  const existing = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { fulfillments: true },
  });
  if (!existing) throw new OrderError("Order not found", 404);

  const isOwner = existing.customerId === input.actorId;
  const isAdmin = input.actorRole === "admin";
  if (!isOwner && !isAdmin) throw new OrderError("Forbidden", 403);

  if (existing.status === "CANCELLED") {
    const cancelled = await findOrderWithRelations(prisma, existing.id);
    if (!cancelled) throw new OrderError("Order not found", 404);
    return cancelled;
  }

  const cancellable = existing.fulfillments.every((fulfillment) =>
    canFulfillmentBeCancelled(fulfillment.status),
  );
  if (!cancellable) {
    throw new OrderError(
      "This order cannot be cancelled because at least one shipment has already been dispatched.",
      400,
    );
  }

  await prisma.$transaction(async (tx) => {
    // Serialize with seller fulfilment updates by locking the parent row first.
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${existing.id} FOR UPDATE`;
    const current = await tx.order.findUnique({
      where: { id: existing.id },
      select: { status: true, paymentStatus: true },
    });
    if (!current) throw new OrderError("Order not found", 404);
    if (current.status === "CANCELLED") return;

    // Re-read and conditionally claim every active fulfilment. If a seller
    // dispatched a shipment between the pre-check and this transaction, the
    // claim count will not match and the whole cancellation rolls back.
    const rows = await tx.orderFulfillment.findMany({
      where: { orderId: existing.id },
      select: { id: true, status: true },
    });
    const active = rows.filter((row) => row.status !== "CANCELLED");
    if (active.some((row) => !canFulfillmentBeCancelled(row.status))) {
      throw new OrderError(
        "This order cannot be cancelled because at least one shipment has already been dispatched.",
        409,
      );
    }

    const claimed = await tx.orderFulfillment.updateMany({
      where: {
        orderId: existing.id,
        status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] },
      },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: input.reason?.trim() || "Cancelled",
      },
    });
    if (claimed.count !== active.length) {
      throw new OrderError(
        "The order changed while it was being cancelled. Refresh and try again.",
        409,
      );
    }

    const data: Prisma.OrderUpdateInput = {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelReason: input.reason?.trim() || "Cancelled",
    };
    if (current.paymentStatus === "PAID") {
      data.refundStatus = "REQUESTED";
      data.refundReason = input.reason?.trim() || "Cancelled order refund";
      data.refundRequestedAt = new Date();
    }

    await tx.order.update({ where: { id: existing.id }, data });
    await releaseOrderStockTx(tx, existing.id);

    await tx.orderEvent.create({
      data: {
        orderId: existing.id,
        actorId: input.actorId,
        actorRole: isAdmin ? "admin" : "customer",
        event: "order_cancelled",
        note: input.reason?.trim() || "Order cancelled",
      },
    });

    const refundLabel =
      REFUND_STATUS_LABELS[String(data.refundStatus ?? existing.refundStatus)] ??
      existing.refundStatus;

    await enqueueOrderStatusEvent(tx, {
      orderId: existing.id,
      statusLabel: ORDER_STATUS_LABELS.CANCELLED,
      refundStatusLabel: refundLabel,
      reason: input.reason,
    });

    for (const fulfillment of existing.fulfillments) {
      await enqueueOrderStatusEvent(tx, {
        orderId: existing.id,
        sellerId: fulfillment.sellerId,
        statusLabel: ORDER_STATUS_LABELS.CANCELLED,
        refundStatusLabel: refundLabel,
        reason: input.reason,
      });
    }
  });

  void processOutboxSafely();
  const updated = await findOrderWithRelations(prisma, existing.id);
  if (!updated) throw new OrderError("Order not found after cancellation", 404);
  return updated;
}

export async function requestOrderAction(input: {
  orderId: string;
  actorId: string;
  actorRole: string;
  action: "request_return" | "request_refund";
  reason: string;
}): Promise<OrderWithRelations> {
  const reason = input.reason.trim().slice(0, 1000);
  if (!reason) throw new OrderError("A reason is required.", 400);
  const isAdmin = input.actorRole === "admin";

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${input.orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      include: { fulfillments: true },
    });
    if (!order) throw new OrderError("Order not found", 404);

    const isOwner = order.customerId === input.actorId;
    if (!isOwner && !isAdmin) throw new OrderError("Forbidden", 403);

    if (input.action === "request_return" && order.status !== "DELIVERED") {
      throw new OrderError("Return can only be requested for delivered orders.", 400);
    }
    if (input.action === "request_refund") {
      if (order.paymentStatus !== "PAID") {
        throw new OrderError("Refund can only be requested for paid orders.", 400);
      }
      if (order.refundStatus !== "NONE") {
        throw new OrderError("A refund has already been requested for this order.", 400);
      }
      if (order.status === "CANCELLED" || order.status === "REFUNDED") {
        throw new OrderError("Refund cannot be requested at this stage.", 400);
      }
    }

    const now = new Date();
    const data: Prisma.OrderUpdateInput = {};

    if (input.action === "request_return") {
      data.status = "RETURN_REQUESTED";
      data.returnRequestedAt = now;
      data.returnReason = reason;
      if (order.paymentStatus === "PAID") {
        data.refundStatus = "REQUESTED";
        data.refundRequestedAt = now;
        data.refundReason = reason;
      }
    } else {
      data.refundStatus = "REQUESTED";
      data.refundReason = reason;
      data.refundRequestedAt = now;
    }

    await tx.order.update({ where: { id: order.id }, data });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        actorId: input.actorId,
        actorRole: isAdmin ? "admin" : "customer",
        event: input.action === "request_return" ? "return_requested" : "refund_requested",
        note: reason,
      },
    });

    const statusLabel =
      input.action === "request_return"
        ? ORDER_STATUS_LABELS.RETURN_REQUESTED
        : ORDER_STATUS_LABELS[order.status] ?? order.status;
    const refundLabel =
      REFUND_STATUS_LABELS[String(data.refundStatus ?? order.refundStatus)] ??
      order.refundStatus;

    await enqueueOrderStatusEvent(tx, {
      orderId: order.id,
      statusLabel,
      refundStatusLabel: refundLabel,
      reason,
    });

    for (const fulfillment of order.fulfillments) {
      await enqueueOrderStatusEvent(tx, {
        orderId: order.id,
        sellerId: fulfillment.sellerId,
        statusLabel,
        refundStatusLabel: refundLabel,
        reason,
      });
    }
  });

  void processOutboxSafely();
  const updated = await findOrderWithRelations(prisma, input.orderId);
  if (!updated) throw new OrderError("Order not found after update", 404);
  return updated;
}

export async function sellerUpdateFulfillment(input: {
  orderId: string;
  sellerId: string;
  actorId: string;
  action: string;
  status?: string;
  reason?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  cashCollected?: boolean;
}): Promise<OrderWithRelations> {
  const initial = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: {
      fulfillments: true,
      items: { include: { product: { select: { sellerId: true } } } },
    },
  });
  if (!initial) throw new OrderError("Order not found", 404);
  if (!initial.items.some((item) => item.product.sellerId === input.sellerId)) {
    throw new OrderError("Forbidden", 403);
  }
  if (!initial.fulfillments.some((row) => row.sellerId === input.sellerId)) {
    throw new OrderError("Seller fulfilment not found", 404);
  }

  const isReturnAction = [
    "approve_return",
    "reject_return",
    "approve_refund",
    "reject_refund",
    "mark_refunded",
  ].includes(input.action);
  if (isReturnAction && initial.fulfillments.length > 1) {
    throw new OrderError(
      "Returns and refunds for multi-seller orders must be handled by an administrator.",
      403,
      "MULTI_SELLER_RETURN",
    );
  }

  await prisma.$transaction(async (tx) => {
    // Lock the parent order first (same lock order as cancelOrder) so all
    // status/refund transitions for one order serialize cleanly.
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${input.orderId} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({
      where: { id: input.orderId },
      include: { fulfillments: true },
    });
    const fulfillment = order.fulfillments.find((row) => row.sellerId === input.sellerId);
    if (!fulfillment) throw new OrderError("Seller fulfilment not found", 404);

    const now = new Date();
    const fulfillmentData: Prisma.OrderFulfillmentUpdateManyMutationInput = {};

    if (input.action === "set_status") {
      const next = input.status ?? "";
      if (!canSellerSetStatus(fulfillment.status, next)) {
        throw new OrderError("That status change is not allowed for this shipment.", 400);
      }
      fulfillmentData.status = next;
      if (next === "CONFIRMED") fulfillmentData.shippedAt = null;
      if (next === "SHIPPED") fulfillmentData.shippedAt = now;
      if (next === "DELIVERED") fulfillmentData.deliveredAt = now;
      if (next === "CANCELLED") {
        fulfillmentData.cancelledAt = now;
        fulfillmentData.cancelReason = input.reason?.trim() || "Cancelled by seller";
      }
      if (input.trackingNumber) fulfillmentData.trackingNumber = input.trackingNumber.slice(0, 200);
      if (input.carrier) fulfillmentData.carrier = input.carrier.slice(0, 100);

      const claimed = await tx.orderFulfillment.updateMany({
        where: { id: fulfillment.id, status: fulfillment.status },
        data: fulfillmentData,
      });
      if (claimed.count !== 1) {
        throw new OrderError("This shipment changed while you were updating it. Refresh and try again.", 409);
      }

      if (next === "CANCELLED") {
        await releaseOrderStockTx(tx, order.id, input.sellerId);
        if (order.paymentStatus === "PAID" && order.refundStatus === "NONE") {
          await tx.order.update({
            where: { id: order.id },
            data: {
              refundStatus: "REQUESTED",
              refundReason: input.reason?.trim() || "Seller cancelled a paid order",
              refundRequestedAt: now,
            },
          });
        }
      }

      if (next === "DELIVERED" && input.cashCollected) {
        await collectCashInTx(tx, order.id, input.sellerId, input.actorId);
      }
    } else if (input.action === "update_tracking") {
      if (!input.trackingNumber) throw new OrderError("Tracking number is required", 400);
      if (["DELIVERED", "CANCELLED"].includes(fulfillment.status)) {
        throw new OrderError("Tracking cannot be updated for a closed shipment.", 400);
      }
      const claimed = await tx.orderFulfillment.updateMany({
        where: { id: fulfillment.id, status: fulfillment.status },
        data: {
          trackingNumber: input.trackingNumber.slice(0, 200),
          carrier: input.carrier?.slice(0, 100) ?? fulfillment.carrier,
        },
      });
      if (claimed.count !== 1) {
        throw new OrderError("Tracking cannot be updated for a closed shipment.", 409);
      }
    } else if (input.action === "mark_cash_collected") {
      await collectCashInTx(tx, order.id, input.sellerId, input.actorId);
    } else if (input.action === "approve_return") {
      if (order.status !== "RETURN_REQUESTED") {
        throw new OrderError("There is no return to approve.", 400);
      }
      await tx.orderFulfillment.update({
        where: { id: fulfillment.id },
        data: { status: "DELIVERED" },
      });
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "RETURN_REQUESTED" },
        data: {
          status: "RETURNED",
          ...(order.refundStatus === "REQUESTED" ? { refundStatus: "APPROVED" } : {}),
        },
      });
      if (claimed.count !== 1) {
        throw new OrderError("The order changed while you were updating it. Refresh and try again.", 409);
      }
      await releaseOrderStockTx(tx, order.id, input.sellerId);
    } else if (input.action === "reject_return") {
      if (order.status !== "RETURN_REQUESTED") {
        throw new OrderError("There is no return to reject.", 400);
      }
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "RETURN_REQUESTED" },
        data: {
          status: "DELIVERED",
          refundStatus: "REJECTED",
          refundReason: input.reason?.trim() || order.refundReason,
        },
      });
      if (claimed.count !== 1) {
        throw new OrderError("The order changed while you were updating it. Refresh and try again.", 409);
      }
    } else if (input.action === "approve_refund") {
      if (order.refundStatus !== "REQUESTED") {
        throw new OrderError("There is no refund request to review.", 400);
      }
      const claimed = await tx.order.updateMany({
        where: { id: order.id, refundStatus: "REQUESTED" },
        data: { refundStatus: "APPROVED" },
      });
      if (claimed.count !== 1) {
        throw new OrderError("The refund request changed while you were updating it. Refresh and try again.", 409);
      }
    } else if (input.action === "reject_refund") {
      if (order.refundStatus !== "REQUESTED") {
        throw new OrderError("There is no refund request to review.", 400);
      }
      const claimed = await tx.order.updateMany({
        where: { id: order.id, refundStatus: "REQUESTED" },
        data: {
          refundStatus: "REJECTED",
          status: order.status === "RETURN_REQUESTED" ? "DELIVERED" : order.status,
        },
      });
      if (claimed.count !== 1) {
        throw new OrderError("The refund request changed while you were updating it. Refresh and try again.", 409);
      }
    } else if (input.action === "mark_refunded") {
      if (!["APPROVED", "PROCESSING"].includes(order.refundStatus)) {
        throw new OrderError("Approve the refund before marking it as refunded.", 400);
      }
      const claimed = await tx.order.updateMany({
        where: { id: order.id, refundStatus: { in: ["APPROVED", "PROCESSING"] } },
        data: {
          refundStatus: "REFUNDED",
          refundedAt: now,
          status: "REFUNDED",
          ...(order.paymentStatus === "PAID" ? { paymentStatus: "REFUNDED" } : {}),
        },
      });
      if (claimed.count !== 1) {
        throw new OrderError("The refund request changed while you were updating it. Refresh and try again.", 409);
      }
    } else {
      throw new OrderError("Unsupported action", 400);
    }

    const updated = await syncParentOrder(tx, order.id);
    const nextFulfillment = updated.fulfillments.find((row) => row.sellerId === input.sellerId);

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        actorId: input.actorId,
        actorRole: "seller",
        event: input.action,
        note:
          input.action === "set_status"
            ? `Seller moved shipment to ${nextFulfillment?.status ?? input.status}`
            : `Seller action: ${input.action}`,
      },
    });

    if (input.action !== "mark_cash_collected") {
      await enqueueOrderStatusEvent(tx, {
        orderId: order.id,
        statusLabel: ORDER_STATUS_LABELS[updated.status] ?? updated.status,
        refundStatusLabel: REFUND_STATUS_LABELS[updated.refundStatus] ?? updated.refundStatus,
        reason: input.reason,
      });
    }
  });

  void processOutboxSafely();
  const updated = await findOrderWithRelations(prisma, initial.id);
  if (!updated) throw new OrderError("Order not found after update", 404);
  return updated;
}

async function collectCashInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  sellerId: string,
  actorId: string,
): Promise<void> {
  // Serialize collections for the whole order; otherwise two sellers marking
  // cash at once can each see the other as unpaid and never flip PAID.
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { fulfillments: true },
  });
  if (!order) throw new OrderError("Order not found", 404);
  if (order.paymentProvider !== "cod") {
    throw new OrderError("Cash collection is only valid for COD orders.", 400);
  }

  const fulfillment = order.fulfillments.find((row) => row.sellerId === sellerId);
  if (!fulfillment) throw new OrderError("Seller fulfilment not found", 404);
  if (fulfillment.status !== "DELIVERED") {
    throw new OrderError("Cash can only be collected after delivery.", 400);
  }
  if (fulfillment.cashCollectedAt) return; // idempotent

  const claimed = await tx.orderFulfillment.updateMany({
    where: { id: fulfillment.id, cashCollectedAt: null },
    data: { cashCollectedAt: new Date(), cashCollectedBy: actorId },
  });
  if (claimed.count !== 1) return; // another request already recorded it

  const active = order.fulfillments.filter((row) => row.status !== "CANCELLED");
  const allCollected = active.every(
    (row) => row.sellerId === sellerId || row.cashCollectedAt !== null,
  );

  if (allCollected) {
    await tx.order.updateMany({
      where: { id: orderId, paymentStatus: { not: "PAID" } },
      data: {
        paymentStatus: "PAID",
        paidAt: order.paidAt ?? new Date(),
      },
    });
  }

  await enqueueOrderStatusEvent(tx, {
    orderId,
    statusLabel: "Payment received",
    refundStatusLabel: REFUND_STATUS_LABELS[order.refundStatus] ?? order.refundStatus,
    cashCollected: true,
  });
}

export async function markCodCashCollected(input: {
  orderId: string;
  sellerId: string;
  actorId: string;
}): Promise<OrderWithRelations> {
  await prisma.$transaction(async (tx) => {
    await collectCashInTx(tx, input.orderId, input.sellerId, input.actorId);
  });
  void processOutboxSafely();
  const updated = await findOrderWithRelations(prisma, input.orderId);
  if (!updated) throw new OrderError("Order not found after cash collection", 404);
  return updated;
}
