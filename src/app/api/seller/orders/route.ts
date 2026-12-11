import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import type { SellerOrder } from "@/lib/orders";
import {
  OrderError,
  ORDER_INCLUDE,
  sellerUpdateFulfillment,
  type OrderWithRelations,
} from "@/lib/order-service";

async function authorizeSeller(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return { status: 401, error: "Unauthorized" } as const;
  }

  const sellerProfile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, userId: true },
  });

  if (sellerProfile) return { sellerProfile, userId: session.user.id } as const;

  return {
    status: 403,
    error: "A seller store profile is required. Administrators should use the admin order tools.",
  } as const;
}

function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function serializeSellerOrder(order: OrderWithRelations, sellerId: string): SellerOrder {
  const fulfillment = order.fulfillments.find((row) => row.sellerId === sellerId);
  const items = order.items.filter((item) => item.product.sellerId === sellerId);

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: fulfillment?.status ?? order.status,
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    paymentProvider: order.paymentProvider,
    totalAmount: Number(order.totalAmount),
    sellerSubtotal: items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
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
    refundRequestedAt: order.refundRequestedAt?.toISOString() ?? null,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    returnRequestedAt: order.returnRequestedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    customer: order.customer,
    items: items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: Number(item.price),
      product: {
        id: item.product.id,
        title: item.product.title,
        slug: item.product.slug,
        images: item.product.images.map((image) => ({ url: image.url })),
      },
    })),
  };
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await authorizeSeller(request);
    if ("error" in authResult) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    const orders = await prisma.order.findMany({
      where: {
        items: { some: { product: { sellerId: authResult.sellerProfile.id } } },
      },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: "desc" },
    });

    const result = orders.map((order) =>
      serializeSellerOrder(order, authResult.sellerProfile.id),
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching seller orders:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await authorizeSeller(request);
    if ("error" in authResult) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status });
    }

    const body = await request.json().catch(() => null);
    const orderId = cleanString(body?.orderId, 200);
    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
    }

    const action = cleanString(body?.action, 40) ?? "set_status";
    const updated = await sellerUpdateFulfillment({
      orderId,
      sellerId: authResult.sellerProfile.id,
      actorId: authResult.userId,
      action,
      status: cleanString(body?.status, 40) ?? undefined,
      reason: cleanString(body?.reason, 1000),
      trackingNumber: cleanString(body?.trackingNumber, 200),
      carrier: cleanString(body?.carrier, 100),
      cashCollected: body?.cashCollected === true,
    });

    return NextResponse.json(serializeSellerOrder(updated, authResult.sellerProfile.id));
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("Error updating seller order:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
