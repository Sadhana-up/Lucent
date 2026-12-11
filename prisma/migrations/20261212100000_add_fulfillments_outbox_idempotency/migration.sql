-- Per-seller fulfilments, durable notifications/outbox, checkout idempotency,
-- and database-backed rate limiting.
--
-- Backfill policy:
--   * One fulfilment is created for every (order, seller) pair already present.
--   * Parent statuses are mapped to the seller fulfilment status.
--   * Existing order tracking is copied only for single-seller orders.
--   * COD cash-collected timestamps are backfilled for already-paid COD orders.
--   * Historical paymentProvider values (including legacy "khalti") are kept.

CREATE TABLE "OrderFulfillment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "trackingNumber" TEXT,
    "carrier" TEXT,
    "shippedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "cashCollectedAt" TIMESTAMP(3),
    "cashCollectedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderFulfillment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrderFulfillment_orderId_sellerId_key"
    ON "OrderFulfillment"("orderId", "sellerId");
CREATE INDEX "OrderFulfillment_sellerId_status_createdAt_idx"
    ON "OrderFulfillment"("sellerId", "status", "createdAt");
CREATE INDEX "OrderFulfillment_orderId_idx"
    ON "OrderFulfillment"("orderId");

ALTER TABLE "OrderFulfillment"
    ADD CONSTRAINT "OrderFulfillment_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderFulfillment"
    ADD CONSTRAINT "OrderFulfillment_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill one fulfilment per existing order/seller pair.
INSERT INTO "OrderFulfillment" (
    "id", "orderId", "sellerId", "status",
    "trackingNumber", "carrier", "shippedAt", "deliveredAt",
    "cancelledAt", "cancelReason", "cashCollectedAt", "cashCollectedBy",
    "createdAt", "updatedAt"
)
SELECT DISTINCT ON (o."id", p."sellerId")
    'of_' || md5(o."id" || ':' || p."sellerId"),
    o."id",
    p."sellerId",
    CASE
        WHEN o."status" IN ('RETURN_REQUESTED', 'RETURNED', 'REFUNDED') THEN 'DELIVERED'
        WHEN o."status" IN ('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED')
            THEN o."status"
        ELSE 'PENDING'
    END,
    CASE WHEN seller_count."cnt" = 1 THEN o."trackingNumber" ELSE NULL END,
    CASE WHEN seller_count."cnt" = 1 THEN o."carrier" ELSE NULL END,
    o."shippedAt",
    o."deliveredAt",
    o."cancelledAt",
    o."cancelReason",
    CASE
        WHEN o."paymentStatus" = 'PAID' AND o."paymentProvider" = 'cod'
            THEN COALESCE(o."paidAt", o."deliveredAt", o."createdAt")
        ELSE NULL
    END,
    NULL,
    o."createdAt",
    o."updatedAt"
FROM "Order" o
JOIN "OrderItem" oi ON oi."orderId" = o."id"
JOIN "Product" p ON p."id" = oi."productId"
JOIN (
    SELECT oi2."orderId", COUNT(DISTINCT p2."sellerId") AS "cnt"
    FROM "OrderItem" oi2
    JOIN "Product" p2 ON p2."id" = oi2."productId"
    GROUP BY oi2."orderId"
) seller_count ON seller_count."orderId" = o."id"
ORDER BY o."id", p."sellerId";

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "orderId" TEXT,
    "data" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedupeKey" TEXT NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");
CREATE INDEX "Notification_userId_readAt_createdAt_idx"
    ON "Notification"("userId", "readAt", "createdAt");
CREATE INDEX "Notification_orderId_idx" ON "Notification"("orderId");

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OutboxEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "orderId" TEXT,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "processedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OutboxEvent_dedupeKey_key" ON "OutboxEvent"("dedupeKey");
CREATE INDEX "OutboxEvent_status_availableAt_idx"
    ON "OutboxEvent"("status", "availableAt");
CREATE INDEX "OutboxEvent_orderId_idx" ON "OutboxEvent"("orderId");

CREATE TABLE "IdempotencyKey" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROCESSING',
    "orderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IdempotencyKey_userId_key_key"
    ON "IdempotencyKey"("userId", "key");
CREATE INDEX "IdempotencyKey_status_expiresAt_idx"
    ON "IdempotencyKey"("status", "expiresAt");

CREATE TABLE "ApiRateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiRateLimit_pkey" PRIMARY KEY ("key")
);
