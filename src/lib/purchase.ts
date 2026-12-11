import { prisma } from "@/lib/prisma";

/**
 * A review is "verified" only when the buyer has a paid, non-cancelled order
 * containing the product. COD orders become PAID when cash is recorded.
 */
export async function hasVerifiedPurchase(userId: string, productId: string): Promise<boolean> {
  const order = await prisma.order.findFirst({
    where: {
      customerId: userId,
      paymentStatus: "PAID",
      status: { notIn: ["CANCELLED", "REFUNDED"] },
      items: { some: { productId } },
    },
    select: { id: true },
  });
  return Boolean(order);
}
