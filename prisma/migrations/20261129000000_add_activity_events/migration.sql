-- Activity tracking for the recommendation system: an append-only event log of
-- user interactions (views, searches, add-to-cart, wishlist, purchase, review)
-- with an implicit-signal weight. Purely additive; no existing data is changed.

-- CreateTable
CREATE TABLE "activityEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "type" TEXT NOT NULL,
    "productId" TEXT,
    "query" TEXT,
    "metadata" JSONB,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activityEvent_userId_createdAt_idx" ON "activityEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "activityEvent_productId_createdAt_idx" ON "activityEvent"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "activityEvent_type_createdAt_idx" ON "activityEvent"("type", "createdAt");

-- AddForeignKey
ALTER TABLE "activityEvent" ADD CONSTRAINT "activityEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activityEvent" ADD CONSTRAINT "activityEvent_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
