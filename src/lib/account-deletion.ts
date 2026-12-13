import fs from "fs/promises";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveUploadPath } from "@/lib/uploads";

export class AccountDeletionError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "AccountDeletionError";
  }
}

const ACTIVE_ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "RETURN_REQUESTED",
];

const ACTIVE_REFUND_STATUSES = ["REQUESTED", "APPROVED", "PROCESSING"];

const ACTIVE_ORDER_CONDITIONS: Prisma.OrderWhereInput[] = [
  { status: { in: ACTIVE_ORDER_STATUSES } },
  // A delivered COD order is still an open financial obligation until cash is
  // recorded as collected.
  { status: "DELIVERED", paymentStatus: { not: "PAID" } },
  { refundStatus: { in: ACTIVE_REFUND_STATUSES } },
];

async function assertNoActiveOrders(
  tx: Prisma.TransactionClient,
  where: Prisma.OrderWhereInput,
): Promise<void> {
  const active = await tx.order.count({
    where: {
      ...where,
      OR: ACTIVE_ORDER_CONDITIONS,
    },
  });

  if (active > 0) {
    throw new AccountDeletionError(
      "You have an order that is still in progress or awaiting payment. Complete or cancel it before deleting your account.",
      409,
      "ACTIVE_ORDERS",
    );
  }
}

/**
 * Deletes an account without destroying financial/order history.
 *
 * Better Auth's built-in deleteUser removes the user row, but Lucent's
 * `Order.customer` and product/order relations are `Restrict` on purpose. This
 * routine anonymises the user in place, revokes all credentials/sessions and
 * removes personal data, while retaining order records required for accounting
 * and dispute handling (with delivery PII scrubbed).
 */
export async function deleteAccount(userId: string): Promise<{
  sellerProfileAnonymized: boolean;
  ordersRetained: number;
}> {
  const result = await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) {
        throw new AccountDeletionError("Account not found.", 404, "NOT_FOUND");
      }
      if (user.role === "admin") {
        throw new AccountDeletionError(
          "Administrator accounts cannot be deleted through this endpoint.",
          403,
          "ADMIN_ACCOUNT",
        );
      }

      const seller = await tx.sellerProfile.findUnique({
        where: { userId },
        select: { id: true, logo: true, banner: true },
      });
      const mediaUrls: string[] = [];
      if (user.image) mediaUrls.push(user.image);
      if (seller?.logo) mediaUrls.push(seller.logo);
      if (seller?.banner) mediaUrls.push(seller.banner);

      // Buyer side and seller side are checked independently. A user who is
      // both must have no open obligation in either role.
      await assertNoActiveOrders(tx, { customerId: userId });
      if (seller) {
        await assertNoActiveOrders(tx, {
          items: { some: { product: { sellerId: seller.id } } },
        });
      }

      const now = new Date();
      const orderIds = (
        await tx.order.findMany({
          where: { customerId: userId },
          select: { id: true },
        })
      ).map((order) => order.id);

      // 1. Revoke authentication and sessions.
      await tx.session.deleteMany({ where: { userId } });
      await tx.account.deleteMany({ where: { userId } });
      await tx.verification.deleteMany({ where: { identifier: user.email } });

      // 2. Remove personal workspace data.
      await tx.cart.deleteMany({ where: { userId } });
      await tx.wishlist.deleteMany({ where: { userId } });
      await tx.recentlyViewed.deleteMany({ where: { userId } });
      await tx.address.deleteMany({ where: { userId } });
      await tx.review.deleteMany({ where: { userId } });
      await tx.routineCompletion.deleteMany({ where: { userId } });
      await tx.routine.deleteMany({ where: { userId } });
      await tx.activityEvent.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.idempotencyKey.deleteMany({ where: { userId } });
      await tx.apiRateLimit.deleteMany({ where: { key: { contains: userId } } });
      await tx.rateLimit.deleteMany({ where: { key: { contains: user.email } } });

      // 3. Remove actor identity from audit/order events. Keep the event rows
      //    themselves so order history and moderation remain coherent.
      await tx.auditLog.updateMany({
        where: { actorId: userId },
        data: { actorId: null, metadata: Prisma.DbNull },
      });
      await tx.orderEvent.updateMany({
        where: { actorId: userId },
        data: { actorId: null, note: null },
      });

      // 4. Keep orders for financial/legal retention, but strip delivery PII
      //    and free-text reasons that may contain personal information.
      if (orderIds.length > 0) {
        await tx.order.updateMany({
          where: { customerId: userId },
          data: {
            shippingAddress: "Address removed",
            latitude: null,
            longitude: null,
            contactPhone: "Removed",
            notes: null,
            cancelReason: null,
            returnReason: null,
            refundReason: null,
          },
        });
        await tx.orderFulfillment.updateMany({
          where: { orderId: { in: orderIds } },
          data: { cancelReason: null },
        });
      }
      await tx.orderFulfillment.updateMany({
        where: { cashCollectedBy: userId },
        data: { cashCollectedBy: null },
      });

      // 5. Seller content is archived, not deleted: order items and routine
      //    steps still reference products. Public pages only show ACTIVE.
      if (seller) {
        const products = await tx.product.findMany({
          where: { sellerId: seller.id },
          select: { id: true },
        });
        const productIds = products.map((product) => product.id);

        if (productIds.length > 0) {
          const images = await tx.productImage.findMany({
            where: { productId: { in: productIds } },
            select: { url: true },
          });
          mediaUrls.push(...images.map((image) => image.url));

          await tx.productImage.deleteMany({
            where: { productId: { in: productIds } },
          });
          await tx.cartItem.deleteMany({
            where: { productId: { in: productIds } },
          });
          await tx.wishlist.deleteMany({
            where: { productId: { in: productIds } },
          });
          await tx.recentlyViewed.deleteMany({
            where: { productId: { in: productIds } },
          });

          for (const product of products) {
            await tx.product.update({
              where: { id: product.id },
              data: {
                title: "Archived product",
                slug: `archived-${product.id}`,
                description: "This product is no longer available.",
                status: "ARCHIVED",
                deletedAt: now,
                publishedAt: null,
                stock: 0,
                discountPrice: null,
                ingredients: null,
                usageInstructions: null,
                skinType: null,
                skinConcerns: null,
              },
            });
          }
        }

        await tx.sellerProfile.update({
          where: { id: seller.id },
          data: {
            storeName: "Deleted seller",
            storeSlug: `deleted-${user.id}`,
            bio: null,
            logo: null,
            banner: null,
            contactEmail: null,
            phone: null,
            isVerified: false,
            verifiedAt: null,
          },
        });
      }

      // 6. Anonymise the retained user row. Email must stay unique; the
      //    `.local` domain is not routable.
      await tx.user.update({
        where: { id: userId },
        data: {
          name: "Deleted user",
          email: `deleted+${user.id}@deleted.lucent.local`,
          emailVerified: false,
          image: null,
          role: "customer",
          banned: true,
          banReason: "Account deleted",
          banExpires: null,
          phone: null,
          phoneVerified: null,
          skinType: null,
          skinConcerns: null,
          onboardingCompleted: true,
          onboardingSkipped: false,
          latitude: null,
          longitude: null,
          deliveryAddress: null,
          deliveryCity: null,
          deliveryState: null,
          deliveryPostalCode: null,
        },
      });

      // AI chat sessions/artifacts live in the FastAPI service. Queue a
      // retryable cleanup event so an AI outage cannot block account deletion
      // while still ensuring face photos are removed.
      await tx.outboxEvent.createMany({
        data: [
          {
            type: "account.ai_cleanup",
            dedupeKey: `account:${userId}:ai-cleanup`,
            payload: { userId },
          },
        ],
        skipDuplicates: true,
      });

      return {
        sellerProfileAnonymized: Boolean(seller),
        ordersRetained: orderIds.length,
        mediaUrls,
      };
    },
    { maxWait: 5_000, timeout: 30_000 },
  );

  // Files are removed only after the DB transaction commits. Best-effort:
  // an orphaned file is preferable to rolling back a completed deletion.
  for (const url of result.mediaUrls) {
    const filename = url.split("/").pop();
    if (!filename) continue;
    const resolved = resolveUploadPath(filename);
    if (!resolved) continue;
    await fs.unlink(resolved.filePath).catch(() => undefined);
  }

  return {
    sellerProfileAnonymized: result.sellerProfileAnonymized,
    ordersRetained: result.ordersRetained,
  };
}
