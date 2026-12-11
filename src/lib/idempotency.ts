import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";

export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const PROCESSING_STALE_MS = 2 * 60 * 1000;

export type IdempotencyAcquire =
  | { status: "proceed"; id: string }
  | { status: "replay"; orderId: string }
  | { status: "in_progress" }
  | { status: "conflict" };

export function isValidIdempotencyKey(key: string): boolean {
  return /^[A-Za-z0-9._:-]{8,128}$/.test(key);
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, nested]) => [key, stableValue(nested)]),
    );
  }
  return value;
}

/**
 * Hash the validated checkout payload. Callers must pass normalized values
 * (sorted items, trimmed text) so retries of the same logical request match.
 */
export function hashOrderRequest(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(stableValue(payload)))
    .digest("hex");
}

export function normalizeOrderRequest(input: {
  items: { productId: string; quantity: number }[];
  shippingAddress: string;
  contactPhone: string;
  notes?: string | null;
  paymentMethod: string;
  latitude?: number | null;
  longitude?: number | null;
}) {
  return {
    items: [...input.items]
      .map((item) => ({ productId: item.productId, quantity: item.quantity }))
      .sort((a, b) => a.productId.localeCompare(b.productId)),
    shippingAddress: input.shippingAddress.trim(),
    contactPhone: input.contactPhone.trim(),
    notes: input.notes?.trim() || null,
    paymentMethod: input.paymentMethod,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
  };
}

/**
 * Claim an idempotency key for a checkout attempt.
 *
 * - COMPLETED + same hash -> replay the original order
 * - same key + different hash -> conflict (never return an unrelated order)
 * - PROCESSING -> a concurrent request is still running
 * - FAILED/stale -> allow a safe retry
 */
export async function acquireIdempotencyKey(
  userId: string,
  key: string,
  requestHash: string,
): Promise<IdempotencyAcquire> {
  const existing = await prisma.idempotencyKey.findUnique({
    where: { userId_key: { userId, key } },
  });

  if (existing) {
    if (existing.requestHash !== requestHash) return { status: "conflict" };

    if (existing.status === "COMPLETED" && existing.orderId) {
      return { status: "replay", orderId: existing.orderId };
    }

    if (
      existing.status === "PROCESSING" &&
      Date.now() - existing.updatedAt.getTime() < PROCESSING_STALE_MS
    ) {
      return { status: "in_progress" };
    }

    const reclaimed = await prisma.idempotencyKey.updateMany({
      where: {
        id: existing.id,
        OR: [
          { status: "FAILED" },
          { status: "PROCESSING", updatedAt: { lt: new Date(Date.now() - PROCESSING_STALE_MS) } },
        ],
      },
      data: {
        status: "PROCESSING",
        requestHash,
        orderId: null,
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
      },
    });

    return reclaimed.count === 1
      ? { status: "proceed", id: existing.id }
      : { status: "in_progress" };
  }

  const created = await prisma.idempotencyKey.createMany({
    data: [
      {
        userId,
        key,
        requestHash,
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
      },
    ],
    skipDuplicates: true,
  });

  if (created.count === 0) {
    // A concurrent request created the key between our read and write.
    return acquireIdempotencyKey(userId, key, requestHash);
  }

  const row = await prisma.idempotencyKey.findUnique({
    where: { userId_key: { userId, key } },
    select: { id: true },
  });
  if (!row) throw new Error("Idempotency key could not be created.");
  return { status: "proceed", id: row.id };
}

export async function completeIdempotencyKey(id: string, orderId: string): Promise<void> {
  await prisma.idempotencyKey.update({
    where: { id },
    data: { status: "COMPLETED", orderId },
  });
}

export async function failIdempotencyKey(id: string): Promise<void> {
  await prisma.idempotencyKey.updateMany({
    where: { id, status: "PROCESSING" },
    data: { status: "FAILED" },
  });
}

/** Safe to call opportunistically; expired records are never replayed. */
export async function cleanupExpiredIdempotencyKeys(): Promise<number> {
  const result = await prisma.idempotencyKey.deleteMany({
    where: { expiresAt: { lt: new Date() }, status: { not: "PROCESSING" } },
  });
  return result.count;
}
