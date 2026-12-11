import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const RESERVATION_TTL_MS = 15 * 60 * 1000;

export class InventoryError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "InventoryError";
  }
}

type Tx = Prisma.TransactionClient;

/**
 * Idempotently release reserved stock for an order back to product inventory.
 * Only order items with stockReserved === true are claimed, ensuring
 * double-release is impossible even under concurrent cancellation.
 *
 * Accepts an existing transaction so callers can keep the order-state change
 * and the stock restoration atomic.
 */
export async function releaseOrderStockTx(
  tx: Tx,
  orderId: string,
  sellerId?: string,
): Promise<number> {
  const items = await tx.orderItem.findMany({
    where: {
      orderId,
      stockReserved: true,
      ...(sellerId ? { product: { sellerId } } : {}),
    },
    select: { id: true, productId: true, quantity: true },
  });

  let totalReleased = 0;

  for (const item of items) {
    // Atomic conditional update: only the first caller can claim the row.
    const claimed = await tx.orderItem.updateMany({
      where: { id: item.id, stockReserved: true },
      data: { stockReserved: false },
    });
    if (claimed.count !== 1) continue;

    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });

    totalReleased += item.quantity;
  }

  if (totalReleased > 0) {
    await tx.orderEvent.create({
      data: {
        orderId,
        event: "stock_released",
        note: sellerId
          ? `Released ${totalReleased} reserved units for seller ${sellerId}`
          : `Released ${totalReleased} reserved units back to inventory`,
      },
    });
  }

  return totalReleased;
}

/** Convenience wrapper for callers that do not already hold a transaction. */
export async function releaseOrderStock(
  orderId: string,
  sellerId?: string,
): Promise<number> {
  return prisma.$transaction((tx) => releaseOrderStockTx(tx, orderId, sellerId));
}

/**
 * Expire unpaid payment reservations. COD orders are deliberately excluded:
 * they are not expected to be paid online and must remain active until a
 * business event changes their state.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const expired = await prisma.order.findMany({
    where: {
      paymentStatus: "UNPAID",
      status: "PENDING",
      reservationExpiresAt: { lt: new Date() },
      // Legacy historical rows may have a null provider; those are treated as
      // COD and are never expired by this sweep.
      paymentProvider: { not: "cod" },
    },
    select: { id: true },
  });

  let processedCount = 0;

  for (const order of expired) {
    const cancelled = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          id: order.id,
          status: "PENDING",
          paymentStatus: "UNPAID",
          paymentProvider: { not: "cod" },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: "Payment reservation expired",
        },
      });

      if (updated.count !== 1) return false;

      await tx.orderFulfillment.updateMany({
        where: { orderId: order.id, status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: "Payment reservation expired",
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          event: "reservation_expired",
          note: "Order auto-cancelled due to payment reservation expiration",
        },
      });

      await releaseOrderStockTx(tx, order.id);
      return true;
    });

    if (cancelled) processedCount++;
  }

  return processedCount;
}

let lastSweepAt = 0;
const SWEEP_INTERVAL_MS = 60 * 1000;

/**
 * Throttled lazy sweep so a single-server MVP does not require an external
 * cron scheduler. Safe to run repeatedly and from multiple processes.
 */
export async function lazySweepExpiredReservations(): Promise<void> {
  const now = Date.now();
  if (now - lastSweepAt < SWEEP_INTERVAL_MS) return;
  lastSweepAt = now;
  try {
    await releaseExpiredReservations();
  } catch (err) {
    console.error("Lazy reservation sweep failed:", err);
  }
}
