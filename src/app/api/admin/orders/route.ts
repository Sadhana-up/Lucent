import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import {
  FULFILLMENT_STATUSES,
  ORDER_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  isValidOrderStatus,
} from "@/lib/orders";
import { OrderError, cancelOrder, syncParentOrder } from "@/lib/order-service";
import { enqueueOrderStatusEvent, processOutboxSafely } from "@/lib/outbox";
import { parsePagination } from "@/lib/utils";

const PAYMENT_STATUSES = new Set(["UNPAID", "PAID", "FAILED", "REFUNDED"]);
const REFUND_STATUSES = new Set([
  "NONE",
  "REQUESTED",
  "APPROVED",
  "PROCESSING",
  "REFUNDED",
  "REJECTED",
]);

export async function GET(request: NextRequest) {
  const { error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const { searchParams } = new URL(request.url);
    const pagination = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 100 });
    if (!pagination) {
      return NextResponse.json({ error: "Invalid pagination parameters." }, { status: 400 });
    }
    const { page, limit, skip } = pagination;
    const status = searchParams.get("status") || "";
    const search = searchParams.get("search")?.trim() || "";
    const refundStatus = searchParams.get("refundStatus") || "";

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (refundStatus) where.refundStatus = refundStatus;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { customer: { name: { contains: search, mode: "insensitive" } } },
        { customer: { email: { contains: search, mode: "insensitive" } } },
        { contactPhone: { contains: search, mode: "insensitive" } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, email: true, image: true } },
          items: {
            include: {
              product: {
                include: {
                  images: { take: 1, orderBy: { sortOrder: "asc" } },
                  seller: { select: { storeName: true, storeSlug: true } },
                },
              },
            },
          },
          fulfillments: {
            include: { seller: { select: { storeName: true, storeSlug: true } } },
            orderBy: { createdAt: "asc" },
          },
          events: { orderBy: { createdAt: "desc" }, take: 10 },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return NextResponse.json({
      orders,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Error fetching admin orders:", err);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const { session, error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const body = await request.json().catch(() => null);
    if (!body || !body.orderId) {
      return NextResponse.json({ error: "Missing orderId in request body" }, { status: 400 });
    }

    const { orderId, status, paymentStatus, refundStatus, trackingNumber, carrier, note } = body;

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (
      (trackingNumber !== undefined || carrier !== undefined) &&
      ["CANCELLED", "REFUNDED"].includes(existing.status)
    ) {
      return NextResponse.json(
        { error: "Tracking cannot be updated for a closed order." },
        { status: 400 },
      );
    }

    if (status === "CANCELLED" && existing.status !== "CANCELLED") {
      const updated = await cancelOrder({
        orderId,
        actorId: session.user.id,
        actorRole: "admin",
        reason: note || "Cancelled by admin",
      });
      return NextResponse.json(updated);
    }

    if (status && !isValidOrderStatus(status)) {
      return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
    }
    if (paymentStatus && !PAYMENT_STATUSES.has(paymentStatus)) {
      return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });
    }
    if (refundStatus && !REFUND_STATUSES.has(refundStatus)) {
      return NextResponse.json({ error: "Invalid refund status" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const now = new Date();

      if (status && status !== existing.status) {
        const isFulfillmentStatus = (FULFILLMENT_STATUSES as readonly string[]).includes(status);
        if (isFulfillmentStatus) {
          await tx.orderFulfillment.updateMany({
            where: { orderId, status: { not: "CANCELLED" } },
            data: {
              status,
              ...(status === "CONFIRMED" ? { shippedAt: null, deliveredAt: null } : {}),
              ...(status === "SHIPPED" ? { shippedAt: now } : {}),
              ...(status === "DELIVERED" ? { deliveredAt: now } : {}),
            },
          });
        }
        await tx.order.update({
          where: { id: orderId },
          data: {
            status,
            ...(status === "CONFIRMED" && !existing.confirmedAt ? { confirmedAt: now } : {}),
            ...(status === "SHIPPED" && !existing.shippedAt ? { shippedAt: now } : {}),
            ...(status === "DELIVERED" && !existing.deliveredAt ? { deliveredAt: now } : {}),
            ...(status === "RETURN_REQUESTED" && !existing.returnRequestedAt
              ? { returnRequestedAt: now }
              : {}),
          },
        });
      }

      if (paymentStatus && paymentStatus !== existing.paymentStatus) {
        await tx.order.update({
          where: { id: orderId },
          data: {
            paymentStatus,
            ...(paymentStatus === "PAID" && !existing.paidAt ? { paidAt: now } : {}),
          },
        });

        // Admin confirmation of COD cash also records collection per delivered
        // seller shipment, keeping the fulfilment ledger consistent.
        if (paymentStatus === "PAID" && existing.paymentProvider === "cod") {
          await tx.orderFulfillment.updateMany({
            where: { orderId, status: "DELIVERED", cashCollectedAt: null },
            data: { cashCollectedAt: now, cashCollectedBy: session.user.id },
          });
        }
      }

      if (refundStatus && refundStatus !== existing.refundStatus) {
        const update: Prisma.OrderUpdateInput = { refundStatus };
        if (refundStatus === "REFUNDED") {
          update.refundedAt = now;
          update.refundReason = note || "Refund approved by admin";
          update.status = "REFUNDED";
          if (existing.paymentStatus === "PAID") update.paymentStatus = "REFUNDED";
          if (body.refundAmount !== undefined) {
            const amount = Number(body.refundAmount);
            if (!Number.isFinite(amount) || amount < 0 || amount > Number(existing.totalAmount)) {
              throw new OrderError("Refund amount must be between 0 and the order total.", 400);
            }
            update.refundAmount = amount;
          }
        }
        await tx.order.update({ where: { id: orderId }, data: update });
      }

      if (trackingNumber !== undefined || carrier !== undefined) {
        await tx.order.update({
          where: { id: orderId },
          data: {
            ...(trackingNumber !== undefined ? { trackingNumber } : {}),
            ...(carrier !== undefined ? { carrier } : {}),
          },
        });
        await tx.orderFulfillment.updateMany({
          where: { orderId, status: { not: "CANCELLED" } },
          data: {
            ...(trackingNumber !== undefined ? { trackingNumber } : {}),
            ...(carrier !== undefined ? { carrier } : {}),
          },
        });
      }

      const updated = await syncParentOrder(tx, orderId);

      await tx.orderEvent.create({
        data: {
          orderId,
          actorId: session.user.id,
          actorRole: "admin",
          event: status ? `admin_status_${status.toLowerCase()}` : "admin_update",
          note: note || `Order updated by admin (${session.user.name || session.user.email})`,
        },
      });

      await enqueueOrderStatusEvent(tx, {
        orderId,
        statusLabel: ORDER_STATUS_LABELS[updated.status] ?? updated.status,
        refundStatusLabel: REFUND_STATUS_LABELS[updated.refundStatus] ?? updated.refundStatus,
        reason: note ?? null,
      });
    });

    void processOutboxSafely();

    const updated = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: { select: { id: true, name: true, email: true, image: true } },
        items: {
          include: {
            product: {
              include: {
                images: { take: 1, orderBy: { sortOrder: "asc" } },
                seller: { select: { storeName: true, storeSlug: true } },
              },
            },
          },
        },
        fulfillments: {
          include: { seller: { select: { storeName: true, storeSlug: true } } },
          orderBy: { createdAt: "asc" },
        },
        events: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Error updating admin order:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
