import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { parsePagination } from "@/lib/utils";

const ALLOWED_STATUSES = ["ACTIVE", "DRAFT", "OUT_OF_STOCK", "ARCHIVED"] as const;

export async function GET(request: NextRequest) {
  const { error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const { searchParams } = new URL(request.url);
    const pagination = parsePagination(searchParams, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    if (!pagination) {
      return NextResponse.json(
        { error: "Invalid pagination parameters." },
        { status: 400 },
      );
    }
    const { page, limit, skip } = pagination;
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";

    const where: Record<string, unknown> = { deletedAt: null };
    if (status && (ALLOWED_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { seller: { storeName: { contains: search, mode: "insensitive" } } },
        { category: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [productsRaw, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          category: { select: { id: true, name: true } },
          seller: {
            select: {
              id: true,
              storeName: true,
              storeSlug: true,
              isVerified: true,
            },
          },
          _count: { select: { reviews: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const products = productsRaw.map((p) => ({
      ...p,
      price: Number(p.price),
      discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
    }));

    return NextResponse.json({
      products,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error("Error fetching admin products:", err);
    return NextResponse.json(
      { error: "Failed to fetch products." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const { session, error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const body = await request.json();
    const { productId, status, archive } = body as {
      productId?: string;
      status?: string;
      archive?: boolean;
    };

    if (!productId) {
      return NextResponse.json(
        { error: "productId is required." },
        { status: 400 },
      );
    }

    const existing = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true, title: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (archive) {
      const updated = await prisma.product.update({
        where: { id: productId },
        data: { deletedAt: new Date(), status: "ARCHIVED" },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "archive_product",
          target: `product:${productId}`,
          metadata: { title: existing.title },
        },
      });
      return NextResponse.json({
        ...updated,
        price: Number(updated.price),
        discountPrice:
          updated.discountPrice !== null ? Number(updated.discountPrice) : null,
      });
    }

    if (!status || !(ALLOWED_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { error: "Invalid product status." },
        { status: 400 },
      );
    }

    const updated = await prisma.product.update({
      where: { id: productId },
      data: { status },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "update_product_status",
        target: `product:${productId}`,
        metadata: {
          title: existing.title,
          fromStatus: existing.status,
          toStatus: status,
        },
      },
    });

    return NextResponse.json({
      ...updated,
      price: Number(updated.price),
      discountPrice:
        updated.discountPrice !== null ? Number(updated.discountPrice) : null,
    });
  } catch (err) {
    console.error("Error updating admin product:", err);
    return NextResponse.json(
      { error: "Failed to update product." },
      { status: 500 },
    );
  }
}
