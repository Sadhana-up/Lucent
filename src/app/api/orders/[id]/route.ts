import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { OrderError, cancelOrder, requestOrderAction } from "@/lib/order-service";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: {
          select: { id: true, name: true, email: true, image: true },
        },
        items: {
          include: {
            product: {
              include: {
                images: { orderBy: { sortOrder: "asc" } },
                seller: {
                  select: { storeName: true, storeSlug: true, logo: true },
                },
              },
            },
          },
        },
        fulfillments: {
          include: {
            seller: { select: { id: true, storeName: true, storeSlug: true, logo: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const userRole = (session.user as { role?: string }).role;
    const isOwner = order.customerId === session.user.id;
    const isAdmin = userRole === "admin";

    if (!isOwner && !isAdmin) {
      const sellerProfile = await prisma.sellerProfile.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      const isSeller =
        sellerProfile &&
        order.items.some((item) => item.product.sellerId === sellerProfile.id);
      if (!isSeller) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json(order);
  } catch (error) {
    console.error("Error fetching order:", error);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const action = typeof body.action === "string" ? body.action : "";
    const reason = typeof body.reason === "string" ? body.reason : "";
    const role = (session.user as { role?: string }).role ?? "customer";

    if (action === "cancel" || action === "CANCEL") {
      const updated = await cancelOrder({
        orderId: id,
        actorId: session.user.id,
        actorRole: role,
        reason,
      });
      return NextResponse.json(updated);
    }

    if (action === "request_return") {
      const updated = await requestOrderAction({
        orderId: id,
        actorId: session.user.id,
        actorRole: role,
        action: "request_return",
        reason,
      });
      return NextResponse.json(updated);
    }

    if (action === "request_refund") {
      const updated = await requestOrderAction({
        orderId: id,
        actorId: session.user.id,
        actorRole: role,
        action: "request_refund",
        reason,
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Invalid or unsupported action." }, { status: 400 });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("Error updating order:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
