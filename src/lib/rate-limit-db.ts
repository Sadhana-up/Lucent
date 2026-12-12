import { prisma } from "@/lib/prisma";

export interface DurableRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface RateLimitRow {
  count: number;
  windowStart: Date;
}

/**
 * Fixed-window rate limiter backed by PostgreSQL. Unlike the in-memory
 * limiter, limits are shared across all Next.js processes/containers.
 *
 * Uses a single atomic upsert so concurrent requests cannot under-count.
 */
export async function rateLimitDb(
  key: string,
  options?: { windowMs?: number; max?: number },
): Promise<DurableRateLimitResult> {
  const windowMs = options?.windowMs ?? 60_000;
  const max = options?.max ?? 20;

  const rows = await prisma.$queryRaw<RateLimitRow[]>`
    INSERT INTO "ApiRateLimit" ("key", "count", "windowStart", "updatedAt")
    VALUES (${key}, 1, NOW(), NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "ApiRateLimit"."windowStart" <= NOW() - (${windowMs}::int * INTERVAL '1 millisecond')
          THEN 1
        ELSE "ApiRateLimit"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "ApiRateLimit"."windowStart" <= NOW() - (${windowMs}::int * INTERVAL '1 millisecond')
          THEN NOW()
        ELSE "ApiRateLimit"."windowStart"
      END,
      "updatedAt" = NOW()
    RETURNING "count", "windowStart"
  `;

  const row = rows[0];
  if (!row) {
    // Fail open only if the database returned no row; the caller still has
    // idempotency protection. This should be unreachable.
    return { allowed: true, remaining: max, retryAfterMs: 0, limit: max };
  }

  const count = Number(row.count);
  const windowStart = new Date(row.windowStart).getTime();
  const retryAfterMs = Math.max(0, windowStart + windowMs - Date.now());

  return {
    allowed: count <= max,
    remaining: Math.max(0, max - count),
    retryAfterMs,
    limit: max,
  };
}
