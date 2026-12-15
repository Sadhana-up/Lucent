import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { OrderDetailClient, type OrderDetail } from "./order-detail-client";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function OrderDetailPage({ params }: Props) {
  const { id } = await params;
  const session = await getSession();

  if (!session?.user) {
    redirect(`/sign-in?callbackUrl=/shop/orders/${id}`);
  }

  const order = await prisma.order.findFirst({
    where: { id, customerId: session.user.id },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: { orderBy: { isPrimary: "desc" } },
              seller: { select: { storeName: true, storeSlug: true } },
            },
          },
        },
      },
      fulfillments: {
        include: {
          seller: { select: { storeName: true, storeSlug: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      events: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) notFound();

  const serialized: OrderDetail = {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentProvider: order.paymentProvider,
    refundStatus: order.refundStatus,
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shippingFee),
    discount: Number(order.discount),
    totalAmount: Number(order.totalAmount),
    refundAmount: order.refundAmount !== null ? Number(order.refundAmount) : null,
    shippingAddress: order.shippingAddress,
    latitude: order.latitude,
    longitude: order.longitude,
    contactPhone: order.contactPhone,
    notes: order.notes,
    trackingNumber: order.trackingNumber,
    carrier: order.carrier,
    confirmedAt: order.confirmedAt?.toISOString() ?? null,
    shippedAt: order.shippedAt?.toISOString() ?? null,
    deliveredAt: order.deliveredAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    cancelReason: order.cancelReason,
    returnReason: order.returnReason,
    refundReason: order.refundReason,
    refundRequestedAt: order.refundRequestedAt?.toISOString() ?? null,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    returnRequestedAt: order.returnRequestedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: Number(item.priceSnapshot ?? item.price),
      product: {
        title: item.titleSnapshot || item.product.title,
        slug: item.product.slug,
        image: item.imageSnapshot ?? item.product.images[0]?.url ?? null,
        seller: item.product.seller.storeName,
        sellerSlug: item.product.seller.storeSlug,
      },
    })),
    fulfillments: order.fulfillments.map((f) => ({
      id: f.id,
      status: f.status,
      carrier: f.carrier,
      trackingNumber: f.trackingNumber,
      shippedAt: f.shippedAt?.toISOString() ?? null,
      deliveredAt: f.deliveredAt?.toISOString() ?? null,
      sellerName: f.seller.storeName,
      sellerSlug: f.seller.storeSlug,
    })),
    events: order.events.map((ev) => ({
      id: ev.id,
      event: ev.event,
      note: ev.note,
      createdAt: ev.createdAt.toISOString(),
    })),
  };

  return <OrderDetailClient order={serialized} />;
}
