import type { OrderWithRelations } from "@/lib/order-service";
import type { SellerOrder } from "@/lib/orders";

/**
 * Seller-scoped order projection: only the seller's own items, fulfilment and
 * the minimum delivery contact needed to ship. Never includes the buyer's
 * email or other sellers' items.
 */
export function serializeSellerOrder(
  order: OrderWithRelations,
  sellerId: string,
): SellerOrder {
  const fulfillment = order.fulfillments.find((row) => row.sellerId === sellerId);
  const items = order.items.filter(
    (item) => (item.sellerIdSnapshot ?? item.product.sellerId) === sellerId,
  );

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: fulfillment?.status ?? order.status,
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    paymentProvider: order.paymentProvider,
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shippingFee),
    discount: Number(order.discount),
    currency: order.currency,
    totalAmount: Number(order.totalAmount),
    sellerSubtotal: items.reduce(
      (sum, item) => sum + Number(item.priceSnapshot ?? item.price) * item.quantity,
      0,
    ),
    shippingAddress: order.shippingAddress,
    latitude: order.latitude,
    longitude: order.longitude,
    contactPhone: order.contactPhone,
    notes: order.notes,
    trackingNumber: fulfillment?.trackingNumber ?? null,
    carrier: fulfillment?.carrier ?? null,
    fulfillmentId: fulfillment?.id ?? null,
    cashCollectedAt: fulfillment?.cashCollectedAt?.toISOString() ?? null,
    canMarkCashCollected:
      order.paymentProvider === "cod" &&
      fulfillment?.status === "DELIVERED" &&
      !fulfillment.cashCollectedAt,
    isMultiSeller: order.fulfillments.length > 1,
    cancelledAt: fulfillment?.cancelledAt?.toISOString() ?? order.cancelledAt?.toISOString() ?? null,
    cancelReason: fulfillment?.cancelReason ?? order.cancelReason,
    refundStatus: order.refundStatus,
    refundReason: order.refundReason,
    returnReason: order.returnReason,
    refundAmount: order.refundAmount !== null ? Number(order.refundAmount) : null,
    refundRequestedAt: order.refundRequestedAt?.toISOString() ?? null,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    returnRequestedAt: order.returnRequestedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    customer: { name: order.customer.name },
    items: items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: Number(item.priceSnapshot ?? item.price),
      titleSnapshot: item.titleSnapshot || item.product.title,
      priceSnapshot: Number(item.priceSnapshot ?? item.price),
      imageSnapshot: item.imageSnapshot ?? item.product.images[0]?.url ?? null,
      product: {
        id: item.product.id,
        title: item.titleSnapshot || item.product.title,
        slug: item.product.slug,
        images: item.imageSnapshot
          ? [{ url: item.imageSnapshot }]
          : item.product.images.map((image) => ({ url: image.url })),
      },
    })),
  };
}
