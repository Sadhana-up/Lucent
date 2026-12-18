import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPushToUser } from "@/lib/push";
import {
  sendBuyerOrderUpdateEmail,
  sendNewOrderSellerEmail,
  sendOrderConfirmationEmail,
  sendSellerOrderUpdateEmail,
} from "@/lib/email";

type Tx = Prisma.TransactionClient;

export const OUTBOX_MAX_ATTEMPTS = 5;
const LOCK_STALE_MS = 5 * 60 * 1000;

interface OutboxEventRow {
  id: string;
  type: string;
  dedupeKey: string;
  orderId: string | null;
  payload: unknown;
  attempts: number;
}

interface OrderCreatedPayload {
  orderId: string;
  sellerId?: string;
}

interface OrderStatusPayload {
  orderId: string;
  sellerId?: string;
  statusLabel: string;
  refundStatusLabel: string;
  reason?: string | null;
}

interface AccountCleanupPayload {
  userId: string;
}

async function deleteAiUserData(userId: string): Promise<void> {
  const base = process.env.CHAT_BACKEND_URL?.trim();
  if (!base) {
    throw new Error("CHAT_BACKEND_URL is required for AI account cleanup");
  }

  const key = process.env.INTERNAL_API_KEY?.trim();
  if (!key) {
    throw new Error("INTERNAL_API_KEY is required for AI account cleanup");
  }

  const response = await fetch(
    `${base.replace(/\/+$/, "")}/chat/users/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
      headers: { "X-API-Key": key },
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (!response.ok) {
    throw new Error(`AI account cleanup failed with status ${response.status}`);
  }
}

function notificationTitle(type: string, statusLabel?: string): string {
  switch (type) {
    case "order.created.buyer":
      return "Order received";
    case "order.created.seller":
      return "New order";
    case "order.cash_collected.buyer":
      return "Payment received";
    default:
      return statusLabel ? `Order ${statusLabel.toLowerCase()}` : "Order updated";
  }
}

async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  orderId: string;
  dedupeKey: string;
  data?: Prisma.InputJsonValue;
}): Promise<void> {
  await prisma.notification.upsert({
    where: { dedupeKey: input.dedupeKey },
    update: {},
    create: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      orderId: input.orderId,
      dedupeKey: input.dedupeKey,
      data: input.data,
    },
  });

  // Expo push is best-effort; in-app inbox + email remain the source of truth.
  void sendPushToUser(input.userId, {
    title: input.title,
    body: input.body,
    data: {
      ...(input.data && typeof input.data === "object" && !Array.isArray(input.data)
        ? (input.data as Record<string, unknown>)
        : {}),
      orderId: input.orderId,
      type: input.type,
    },
  }).catch((error) => {
    console.error("[push] delivery failed:", error instanceof Error ? error.name : "unknown");
  });
}

/**
 * Insert the buyer + per-seller order-created events inside the same
 * transaction as the order. Delivery happens later, so an email outage can
 * never roll back a valid order.
 */
export async function enqueueOrderCreatedEvents(
  tx: Tx,
  orderId: string,
  sellerIds: string[],
): Promise<void> {
  const events: Prisma.OutboxEventCreateManyInput[] = [
    {
      type: "order.created.buyer",
      dedupeKey: `order:${orderId}:created:buyer`,
      orderId,
      payload: { orderId } satisfies OrderCreatedPayload,
    },
    ...sellerIds.map((sellerId) => ({
      type: "order.created.seller",
      dedupeKey: `order:${orderId}:created:seller:${sellerId}`,
      orderId,
      payload: { orderId, sellerId } satisfies OrderCreatedPayload,
    })),
  ];

  await tx.outboxEvent.createMany({ data: events, skipDuplicates: true });
}

export async function enqueueOrderStatusEvent(
  tx: Tx,
  input: {
    orderId: string;
    statusLabel: string;
    refundStatusLabel: string;
    reason?: string | null;
    sellerId?: string;
    cashCollected?: boolean;
  },
): Promise<void> {
  const audience = input.sellerId ? `seller:${input.sellerId}` : "buyer";
  const key = input.cashCollected
    ? `order:${input.orderId}:cash-collected:${audience}`
    : `order:${input.orderId}:status:${input.statusLabel}:${input.refundStatusLabel}:${audience}`;

  await tx.outboxEvent.createMany({
    data: [
      {
        type: input.cashCollected
          ? input.sellerId
            ? "order.cash_collected.seller"
            : "order.cash_collected.buyer"
          : input.sellerId
            ? "order.status.seller"
            : "order.status.buyer",
        dedupeKey: key,
        orderId: input.orderId,
        payload: {
          orderId: input.orderId,
          sellerId: input.sellerId,
          statusLabel: input.statusLabel,
          refundStatusLabel: input.refundStatusLabel,
          reason: input.reason ?? null,
        } satisfies OrderStatusPayload,
      },
    ],
    skipDuplicates: true,
  });
}

async function loadOrder(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: { select: { id: true, name: true, email: true } },
      items: {
        include: {
          product: {
            include: {
              seller: {
                include: { user: { select: { email: true } } },
              },
            },
          },
        },
      },
      fulfillments: { include: { seller: { include: { user: { select: { email: true } } } } } },
    },
  });
}

async function handleEvent(event: OutboxEventRow): Promise<void> {
  if (event.type === "account.ai_cleanup") {
    const payload = (event.payload ?? {}) as Partial<AccountCleanupPayload>;
    if (!payload.userId) throw new Error("Missing userId in AI cleanup event");
    await deleteAiUserData(payload.userId);
    return;
  }

  if (!event.orderId) return;

  const order = await loadOrder(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} no longer exists`);

  const payload = (event.payload ?? {}) as Partial<OrderStatusPayload & OrderCreatedPayload>;

  if (event.type === "order.created.buyer") {
    const dedupeKey = event.dedupeKey;
    await createNotification({
      userId: order.customerId,
      type: "order_created",
      title: notificationTitle(event.type),
      body: `Your order ${order.orderNumber} has been placed.`,
      orderId: order.id,
      dedupeKey,
      data: { orderNumber: order.orderNumber },
    });

    if (order.customer.email) {
      await sendOrderConfirmationEmail({
        to: order.customer.email,
        idempotencyKey: event.dedupeKey,
        customerName: order.customer.name || "there",
        orderNumber: order.orderNumber,
        orderId: order.id,
        items: order.items.map((item) => ({
          title: item.product.title,
          quantity: item.quantity,
          price: Number(item.price),
        })),
        totalAmount: Number(order.totalAmount),
        shippingAddress: order.shippingAddress,
        contactPhone: order.contactPhone,
        paidAt: order.paidAt,
        paymentMethod: order.paymentProvider ?? "cod",
      });
    }
    return;
  }

  if (event.type === "order.created.seller") {
    const sellerId = payload.sellerId;
    if (!sellerId) throw new Error("Missing sellerId in seller order event");

    const fulfillment = order.fulfillments.find((row) => row.sellerId === sellerId);
    const seller = fulfillment?.seller;
    if (!seller) throw new Error(`Seller ${sellerId} is not part of order ${order.id}`);

    const items = order.items.filter((item) => item.product.sellerId === sellerId);
    const recipient = seller.contactEmail || seller.user.email;

    await createNotification({
      userId: seller.userId,
      type: "order_created",
      title: notificationTitle(event.type),
      body: `New order ${order.orderNumber} contains ${items.length} of your item(s).`,
      orderId: order.id,
      dedupeKey: event.dedupeKey,
      data: { orderNumber: order.orderNumber, sellerId },
    });

    if (recipient) {
      await sendNewOrderSellerEmail({
        to: recipient,
        idempotencyKey: event.dedupeKey,
        storeName: seller.storeName,
        orderNumber: order.orderNumber,
        items: items.map((item) => ({
          title: item.product.title,
          quantity: item.quantity,
          price: Number(item.price),
        })),
        buyerName: order.customer.name || "A customer",
        buyerEmail: order.customer.email,
        contactPhone: order.contactPhone,
        shippingAddress: order.shippingAddress,
        notes: order.notes,
      });
    }
    return;
  }

  if (event.type === "order.status.buyer" || event.type === "order.cash_collected.buyer") {
    const title = notificationTitle(event.type, payload.statusLabel);
    const body = event.type === "order.cash_collected.buyer"
      ? `Payment for order ${order.orderNumber} has been recorded.`
      : `Order ${order.orderNumber} is now ${payload.statusLabel ?? "updated"}.`;

    await createNotification({
      userId: order.customerId,
      type: event.type === "order.cash_collected.buyer" ? "payment" : "order_status",
      title,
      body,
      orderId: order.id,
      dedupeKey: event.dedupeKey,
      data: {
        orderNumber: order.orderNumber,
        status: order.status,
        refundStatus: order.refundStatus,
      },
    });

    if (order.customer.email && event.type === "order.status.buyer") {
      await sendBuyerOrderUpdateEmail({
        to: order.customer.email,
        idempotencyKey: event.dedupeKey,
        customerName: order.customer.name || "there",
        orderNumber: order.orderNumber,
        orderId: order.id,
        statusLabel: payload.statusLabel ?? order.status,
        refundStatusLabel: payload.refundStatusLabel ?? order.refundStatus,
        reason: payload.reason ?? order.cancelReason ?? order.refundReason,
      });
    }
    return;
  }

  if (event.type === "order.status.seller" || event.type === "order.cash_collected.seller") {
    const sellerId = payload.sellerId;
    if (!sellerId) throw new Error("Missing sellerId in seller status event");

    const fulfillment = order.fulfillments.find((row) => row.sellerId === sellerId);
    if (!fulfillment) throw new Error(`Seller ${sellerId} is not part of order ${order.id}`);
    const seller = fulfillment.seller;

    await createNotification({
      userId: seller.userId,
      type: event.type === "order.cash_collected.seller" ? "payment" : "order_status",
      title: notificationTitle(event.type, payload.statusLabel),
      body: event.type === "order.cash_collected.seller"
        ? `Cash for order ${order.orderNumber} is recorded as collected.`
        : `Order ${order.orderNumber} is now ${payload.statusLabel ?? "updated"}.`,
      orderId: order.id,
      dedupeKey: event.dedupeKey,
      data: { orderNumber: order.orderNumber, sellerId },
    });

    const recipient = seller.contactEmail || seller.user.email;
    if (recipient && event.type === "order.status.seller") {
      await sendSellerOrderUpdateEmail({
        to: recipient,
        idempotencyKey: event.dedupeKey,
        storeName: seller.storeName,
        orderNumber: order.orderNumber,
        orderId: order.id,
        statusLabel: payload.statusLabel ?? order.status,
        refundStatusLabel: payload.refundStatusLabel ?? order.refundStatus,
        reason: payload.reason ?? order.cancelReason ?? order.refundReason,
      });
    }
  }
}

/**
 * Claim and process a batch of outbox rows. Safe to invoke from multiple
 * processes: rows are locked with `FOR UPDATE SKIP LOCKED`.
 */
export async function processOutboxBatch(limit = 20): Promise<number> {
  const staleBefore = new Date(Date.now() - LOCK_STALE_MS);

  await prisma.outboxEvent.updateMany({
    where: { status: "PROCESSING", lockedAt: { lt: staleBefore } },
    data: { status: "FAILED", availableAt: new Date(), lastError: "Lock expired" },
  });

  const events = await prisma.$queryRaw<OutboxEventRow[]>`
    WITH claimed AS (
      SELECT "id" FROM "OutboxEvent"
      WHERE "status" IN ('PENDING', 'FAILED')
        AND "availableAt" <= NOW()
        AND "attempts" < ${OUTBOX_MAX_ATTEMPTS}
      ORDER BY "availableAt" ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "OutboxEvent" e
    SET "status" = 'PROCESSING', "lockedAt" = NOW(), "updatedAt" = NOW()
    FROM claimed
    WHERE e."id" = claimed."id"
    RETURNING e."id", e."type", e."dedupeKey", e."orderId", e."payload", e."attempts"
  `;

  let processed = 0;

  for (const event of events) {
    try {
      await handleEvent(event);
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: "DONE",
          processedAt: new Date(),
          lockedAt: null,
          lastError: null,
        },
      });
      processed++;
    } catch (error) {
      const attempts = event.attempts + 1;
      const dead = attempts >= OUTBOX_MAX_ATTEMPTS;
      const backoffMs = Math.min(60 * 60 * 1000, 2 ** attempts * 1000);
      const message = error instanceof Error ? error.message : String(error);

      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: dead ? "DEAD" : "FAILED",
          attempts,
          lockedAt: null,
          availableAt: dead ? new Date() : new Date(Date.now() + backoffMs),
          lastError: message.slice(0, 2000),
        },
      });

      console.error("[Outbox] delivery failed", {
        eventId: event.id,
        type: event.type,
        attempts,
        dead,
        message,
      });
    }
  }

  return processed;
}

let lastOutboxSweepAt = 0;
const OUTBOX_SWEEP_INTERVAL_MS = 5_000;

/** Opportunistic, throttled sweep for the single-server MVP. */
export async function processOutboxSafely(): Promise<void> {
  const now = Date.now();
  if (now - lastOutboxSweepAt < OUTBOX_SWEEP_INTERVAL_MS) return;
  lastOutboxSweepAt = now;
  try {
    await processOutboxBatch();
  } catch (error) {
    console.error("[Outbox] batch failed", error);
  }
}
