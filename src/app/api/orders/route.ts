import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { parsePagination, parseQuantity, validateNepaliPhone } from "@/lib/utils";
import { trackActivity } from "@/lib/activity";
import { isWithinNepal } from "@/lib/geo";
import { isValidIdempotencyKey } from "@/lib/idempotency";
import { rateLimitDb } from "@/lib/rate-limit-db";
import { OrderError, createCodOrder, MAX_QUANTITY } from "@/lib/order-service";

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (body.paymentMethod && body.paymentMethod !== "cod") {
      return NextResponse.json(
        { error: "Only cash on delivery is available at launch." },
        { status: 400 },
      );
    }

    const {
      items,
      shippingAddress,
      contactPhone,
      notes,
      latitude,
      longitude,
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    if (!shippingAddress || !contactPhone) {
      return NextResponse.json(
        { error: "Shipping address and contact phone are required" },
        { status: 400 },
      );
    }

    const hasLatitude = latitude !== undefined && latitude !== null && latitude !== "";
    const hasLongitude = longitude !== undefined && longitude !== null && longitude !== "";
    if (hasLatitude !== hasLongitude) {
      return NextResponse.json(
        { error: "Both latitude and longitude are required together" },
        { status: 400 },
      );
    }

    let deliveryLatitude: number | null = null;
    let deliveryLongitude: number | null = null;

    if (hasLatitude && hasLongitude) {
      deliveryLatitude = Number(latitude);
      deliveryLongitude = Number(longitude);
      if (!isWithinNepal(deliveryLatitude, deliveryLongitude)) {
        return NextResponse.json(
          { error: "Delivery location must be inside Nepal" },
          { status: 400 },
        );
      }
    }

    if (!validateNepaliPhone(contactPhone)) {
      return NextResponse.json(
        {
          error:
            "Invalid phone number. Please enter a valid Nepali phone number (e.g., +977-98XXXXXXXX)",
        },
        { status: 400 },
      );
    }

    // Validate, deduplicate and cap quantities before touching the database.
    const seenProducts = new Set<string>();
    const validatedItems: Array<{ productId: string; quantity: number }> = [];

    for (const item of items) {
      if (!item.productId || typeof item.productId !== "string") {
        return NextResponse.json(
          { error: "Each item must have a productId" },
          { status: 400 },
        );
      }
      const qty = parseQuantity(item.quantity, { min: 1, max: MAX_QUANTITY });
      if (qty === null) {
        return NextResponse.json(
          { error: `Quantity for item must be between 1 and ${MAX_QUANTITY}` },
          { status: 400 },
        );
      }
      if (seenProducts.has(item.productId)) {
        const existing = validatedItems.find((value) => value.productId === item.productId);
        if (existing) existing.quantity += qty;
      } else {
        seenProducts.add(item.productId);
        validatedItems.push({ productId: item.productId, quantity: qty });
      }
    }

    const idempotencyKey = (
      request.headers.get("idempotency-key") ??
      request.headers.get("x-idempotency-key") ??
      ""
    ).trim();

    if (!isValidIdempotencyKey(idempotencyKey)) {
      return NextResponse.json(
        {
          error:
            "A valid Idempotency-Key header is required (8-128 letters, digits, '.', '_', ':' or '-').",
        },
        { status: 400 },
      );
    }

    // Durable, per-user limit. 15 checkouts per 10 minutes is well above
    // normal usage but stops order spam and accidental request loops.
    const limited = await rateLimitDb(`orders:create:${session.user.id}`, {
      windowMs: 10 * 60 * 1000,
      max: 15,
    });

    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please wait and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, Math.ceil(limited.retryAfterMs / 1000))),
            "X-RateLimit-Limit": String(limited.limit),
            "X-RateLimit-Remaining": "0",
          },
        },
      );
    }

    const result = await createCodOrder({
      userId: session.user.id,
      items: validatedItems,
      shippingAddress: String(shippingAddress),
      contactPhone: String(contactPhone),
      notes: typeof notes === "string" ? notes : null,
      latitude: deliveryLatitude,
      longitude: deliveryLongitude,
      idempotencyKey,
    });

    if (!result.replay) {
      for (const item of validatedItems) {
        void trackActivity({
          userId: session.user.id,
          type: "PURCHASE",
          productId: item.productId,
          metadata: { orderId: result.order.id, quantity: item.quantity },
        });
      }
    }

    return NextResponse.json(
      {
        order: result.order,
        paymentMethod: "cod",
        replay: result.replay,
        message: "Order placed successfully with Cash on Delivery",
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }

    console.error("Error creating order:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const orderNumber = searchParams.get("orderNumber")?.trim() || "";
    const pagination = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 50 });
    if (!pagination) {
      return NextResponse.json({ error: "Invalid pagination parameters." }, { status: 400 });
    }
    const { page, limit, skip } = pagination;

    const where = {
      customerId: session.user.id,
      ...(orderNumber ? { orderNumber } : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { orderBy: { sortOrder: "asc" }, take: 1 },
                },
              },
            },
          },
          fulfillments: {
            select: {
              id: true,
              sellerId: true,
              status: true,
              trackingNumber: true,
              carrier: true,
              deliveredAt: true,
              cashCollectedAt: true,
              seller: {
                select: { storeName: true, storeSlug: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return NextResponse.json({ orders, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Error fetching user orders:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}
