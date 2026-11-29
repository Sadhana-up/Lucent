import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ActivityType =
  | "VIEW"
  | "SEARCH"
  | "ADD_TO_CART"
  | "WISHLIST"
  | "PURCHASE"
  | "REVIEW";

/**
 * Implicit-signal weights. Higher = stronger evidence of interest, used by the
 * recommendation scorer and (later) the offline training job.
 */
export const ACTIVITY_WEIGHTS: Record<ActivityType, number> = {
  VIEW: 1,
  SEARCH: 0.5,
  WISHLIST: 2,
  ADD_TO_CART: 3,
  REVIEW: 4,
  PURCHASE: 5,
};

type TrackInput = {
  userId?: string | null;
  type: ActivityType;
  productId?: string | null;
  query?: string | null;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Fire-and-forget event logging. Never blocks the request path and never throws
 * into the caller — a failed log should not break the user's action.
 */
export function trackActivity(input: TrackInput): void {
  if (!input.userId) return; // anonymous traffic is deliberately skipped for now
  void prisma.activityEvent
    .create({
      data: {
        userId: input.userId,
        type: input.type,
        productId: input.productId ?? null,
        query: input.query ?? null,
        metadata: input.metadata,
        weight: ACTIVITY_WEIGHTS[input.type] ?? 1,
      },
    })
    .catch((error) => console.error("[activity] failed to log event", error));
}
