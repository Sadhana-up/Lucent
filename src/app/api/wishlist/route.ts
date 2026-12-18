import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { trackActivity } from "@/lib/activity";
import { parsePagination } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const pagination = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 50 });
    if (!pagination) {
      return NextResponse.json({ error: "Invalid pagination parameters." }, { status: 400 });
    }
    const { page, limit, skip } = pagination;

    const where = {
      userId: session.user.id,
      product: {
        deletedAt: null,
        seller: { isVerified: true },
      },
    };

    const [items, total] = await Promise.all([
      prisma.wishlist.findMany({
        where,
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
              seller: { select: { storeName: true, storeSlug: true, isVerified: true } },
              reviews: { select: { rating: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.wishlist.count({ where }),
    ]);

    const formatted = items.map((w) => {
      const ratings = w.product.reviews.map((r) => r.rating);
      const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
      return {
        ...w,
        product: {
          ...w.product,
          price: Number(w.product.price),
          discountPrice: w.product.discountPrice !== null ? Number(w.product.discountPrice) : null,
          avgRating: avgRating !== null ? parseFloat(avgRating.toFixed(1)) : null,
          reviewCount: ratings.length,
        },
      };
    });

    return NextResponse.json({
      items: formatted,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    return NextResponse.json({ error: "Failed to fetch wishlist" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const productId = body?.productId;

    if (!productId || typeof productId !== "string") {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    // Removing an item must always work, even if the product later went
    // out of stock, was archived, or its seller lost verification.
    const existing = await prisma.wishlist.findUnique({
      where: { userId_productId: { userId: session.user.id, productId } },
      select: { id: true },
    });

    if (existing) {
      await prisma.wishlist.deleteMany({ where: { id: existing.id } });
      return NextResponse.json({ wishlisted: false });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        seller: { select: { isVerified: true } },
      },
    });
    if (!product || product.status !== "ACTIVE" || product.deletedAt || !product.seller.isVerified) {
      return NextResponse.json({ error: "Product not available" }, { status: 400 });
    }

    try {
      await prisma.wishlist.create({
        data: { userId: session.user.id, productId },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      return NextResponse.json({ wishlisted: true });
    }

    trackActivity({ userId: session.user.id, type: "WISHLIST", productId });

    return NextResponse.json({ wishlisted: true });
  } catch (error) {
    console.error("Error toggling wishlist:", error);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
