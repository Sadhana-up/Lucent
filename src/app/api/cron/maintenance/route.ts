import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredReservations } from "@/lib/inventory";
import { cleanupExpiredIdempotencyKeys } from "@/lib/idempotency";
import { processOutboxBatch } from "@/lib/outbox";

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const provided =
    request.headers.get("x-cron-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Optional external scheduler endpoint. The app also sweeps opportunistically
 * on catalog/notification traffic, but a 1-minute cron makes delivery prompt
 * and bounds retry latency.
 */
export async function POST(request: NextRequest) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [expired, outbox, idempotency, rateLimits] = await Promise.all([
    releaseExpiredReservations(),
    processOutboxBatch(50),
    cleanupExpiredIdempotencyKeys(),
    prisma.apiRateLimit.deleteMany({
      where: { windowStart: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    }),
  ]);

  return NextResponse.json({
    expiredReservations: expired,
    outboxProcessed: outbox,
    idempotencyCleaned: idempotency,
    rateLimitRowsCleaned: rateLimits.count,
  });
}
