import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { OrderError, ORDER_INCLUDE, sellerUpdateFulfillment } from "@/lib/order-service";
import { serializeSellerOrder } from "@/lib/seller-order";

async function authorizeSeller(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return { status: 401, error: "Unauthorized" } as const;
  }

  const sellerProfile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, userId: true, isVerified: true },
  });

  if (sellerProfile?.isVerified) return { sellerProfile, userId: session.user.id } as const;

  if (sellerProfile) {
    return {
      status: 403,
      error: "Your seller account is pending verification.",
    } as const;
  }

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
