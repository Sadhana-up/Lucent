import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { trackActivity } from "@/lib/activity";
import { parseQuantity } from "@/lib/utils";

class CartError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CartError";
  }
}

const MAX_CART_QUANTITY = 20;

async function loadCartSnapshot(userId: string) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
              seller: { select: { storeName: true, storeSlug: true, isVerified: true } },
            },
          },
        },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!cart) return { items: [], total: 0 };

  const items = cart.items.map((item) => {
    const isVerifiedSeller = item.product.seller?.isVerified === true;
    const isAvailable =
      item.product.status === "ACTIVE" &&
      item.product.deletedAt === null &&
      isVerifiedSeller;
    const inStock = isAvailable && item.product.stock >= item.quantity;

    let unavailableReason: string | null = null;
    if (!isVerifiedSeller) {
      unavailableReason = "Seller verification is pending — unavailable for checkout.";
    } else if (item.product.deletedAt !== null || item.product.status !== "ACTIVE") {
      unavailableReason = "This formulation is no longer available.";
    } else if (item.product.stock <= 0) {
      unavailableReason = "Out of stock — remove to proceed to checkout.";
    } else if (item.product.stock < item.quantity) {
      unavailableReason = `Only ${item.product.stock} left in stock — reduce quantity to continue.`;
    }

    return {
      ...item,
      effectivePrice:
        item.product.discountPrice !== null && Number(item.product.discountPrice) > 0
          ? Number(item.product.discountPrice)
          : Number(item.product.price),
      inStock,
      unavailableReason,
      product: {
        ...item.product,
        price: Number(item.product.price),
        discountPrice: item.product.discountPrice !== null ? Number(item.product.discountPrice) : null,
      },
    };
  });

  const total = items.reduce((sum, i) => sum + i.effectivePrice * i.quantity, 0);
  return { items, total };
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(await loadCartSnapshot(session.user.id));
  } catch (error) {
    console.error("Error fetching cart:", error);
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 });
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

    const qty = parseQuantity(body?.quantity ?? 1, { min: 1, max: MAX_CART_QUANTITY });
    if (qty === null) {
      return NextResponse.json({ error: "Quantity must be a whole number between 1 and 20" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        status: true,
        stock: true,
        deletedAt: true,
        seller: { select: { isVerified: true } },
      },
    });

    if (!product || product.status !== "ACTIVE" || product.deletedAt || !product.seller.isVerified) {
      return NextResponse.json({ error: "Product not available" }, { status: 400 });
    }
    if (product.stock < 1) {
      return NextResponse.json({ error: "This product is out of stock." }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.upsert({
        where: { userId: session.user.id },
        create: { userId: session.user.id },
        update: {},
      });
      const item = await tx.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId } },
        create: { cartId: cart.id, productId, quantity: qty },
        update: { quantity: { increment: qty } },
      });
      if (item.quantity > MAX_CART_QUANTITY) {
        throw new CartError("Maximum 20 of any item", 400);
      }
      if (item.quantity > product.stock) {
        throw new CartError(`Only ${product.stock} left in stock.`, 400);
      }
    });

    trackActivity({ userId: session.user.id, type: "ADD_TO_CART", productId, metadata: { quantity: qty } });

    return NextResponse.json({ success: true, ...(await loadCartSnapshot(session.user.id)) });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Error adding to cart:", error);
    return NextResponse.json({ error: "Failed to add to cart" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const itemId = body?.itemId;
    if (!itemId || typeof itemId !== "string") {
      return NextResponse.json({ error: "itemId is required" }, { status: 400 });
    }

    const qty = parseQuantity(body?.quantity, { min: 1, max: MAX_CART_QUANTITY });
    if (qty === null) {
      return NextResponse.json(
        { error: "Quantity must be a whole number between 1 and 20" },
        { status: 400 },
      );
    }

    const item = await prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId: session.user.id } },
      include: {
        product: {
          select: {
            stock: true,
            status: true,
            deletedAt: true,
            seller: { select: { isVerified: true } },
          },
        },
      },
    });
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    if (item.product.status !== "ACTIVE" || item.product.deletedAt || !item.product.seller.isVerified) {
      return NextResponse.json({ error: "Product not available" }, { status: 400 });
    }
    if (qty > item.product.stock) {
      return NextResponse.json(
        { error: `Only ${item.product.stock} left in stock.` },
        { status: 400 },
      );
    }

    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: qty } });
    return NextResponse.json({ success: true, ...(await loadCartSnapshot(session.user.id)) });
  } catch (error) {
    console.error("Error updating cart:", error);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId");
    const clearAll = searchParams.get("clear") === "true";

    const cart = await prisma.cart.findUnique({ where: { userId: session.user.id } });
    if (!cart) return NextResponse.json({ success: true, items: [], total: 0 });

    if (clearAll) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    } else if (itemId) {
      await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    } else {
      return NextResponse.json({ error: "itemId or clear=true required" }, { status: 400 });
    }

    return NextResponse.json({ success: true, ...(await loadCartSnapshot(session.user.id)) });
  } catch (error) {
    console.error("Error removing from cart:", error);
    return NextResponse.json({ error: "Failed to remove from cart" }, { status: 500 });
  }
}
