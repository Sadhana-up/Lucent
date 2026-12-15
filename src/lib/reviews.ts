import { prisma } from "@/lib/prisma";

export async function upsertProductReview(input: {
  productId: string;
  userId: string;
  rating: number;
  comment: string | null;
  orderItemId: string | null;
}) {
  const existing = await prisma.review.findUnique({
    where: {
      productId_userId: { productId: input.productId, userId: input.userId },
    },
    select: { id: true },
  });

  // Atomic upsert on the unique (productId, userId) index: concurrent submits
  // update the same row instead of racing into a duplicate-key failure.
  const review = await prisma.review.upsert({
    where: {
      productId_userId: { productId: input.productId, userId: input.userId },
    },
    update: {
      rating: input.rating,
      comment: input.comment,
      isVerified: true,
      ...(input.orderItemId ? { orderItemId: input.orderItemId } : {}),
    },
    create: {
      productId: input.productId,
      userId: input.userId,
      orderItemId: input.orderItemId,
      rating: input.rating,
      comment: input.comment,
      isVerified: true,
    },
  });

  return { review, created: !existing };
}
