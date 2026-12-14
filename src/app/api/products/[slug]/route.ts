import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { trackActivity } from "@/lib/activity";
import {
  ProductValidationError,
  validateProductWrite,
} from "@/lib/product-validation";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    const { slug } = await params;

    const product = await prisma.product.findFirst({
      where: { OR: [{ slug }, { id: slug }], deletedAt: null },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: true,
        seller: {
          select: {
            id: true,
            userId: true,
            storeName: true,
            storeSlug: true,
            logo: true,
            bio: true,
            isVerified: true,
          },
        },
        reviews: {
          include: {
            user: { select: { name: true, image: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const userRole = (session?.user as { role?: string } | null)?.role;
    const isAdmin = userRole === "admin";
    const isOwner = Boolean(session?.user && product.seller.userId === session.user.id);
    if ((product.status !== "ACTIVE" || !product.seller.isVerified) && !isAdmin && !isOwner) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (
      session?.user &&
      product.status === "ACTIVE" &&
      product.seller.isVerified &&
      !isAdmin &&
      userRole !== "seller"
    ) {
      void trackActivity({ userId: session.user.id, type: "VIEW", productId: product.id });
      void prisma.recentlyViewed
        .upsert({
          where: { userId_productId: { userId: session.user.id, productId: product.id } },
          create: { userId: session.user.id, productId: product.id },
          update: { viewedAt: new Date() },
        })
        .catch(() => {});
    }

    const publicSeller = {
      id: product.seller.id,
      storeName: product.seller.storeName,
      storeSlug: product.seller.storeSlug,
      logo: product.seller.logo,
      bio: product.seller.bio,
      isVerified: product.seller.isVerified,
    };
    const { seller: _seller, ...rest } = product;

    const totalRating = product.reviews.reduce((acc, r) => acc + r.rating, 0);
    const avgRating =
      product.reviews.length > 0
        ? parseFloat((totalRating / product.reviews.length).toFixed(1))
        : null;

    return NextResponse.json({
      ...rest,
      seller: publicSeller,
      price: Number(product.price),
      discountPrice: product.discountPrice !== null ? Number(product.discountPrice) : null,
      avgRating,
      reviewCount: product.reviews.length,
    });
  } catch (error) {
    console.error("Error fetching product detail:", error);
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slug } = await params;
    const existing = await prisma.product.findFirst({
      where: { OR: [{ slug }, { id: slug }], deletedAt: null },
      include: { seller: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const userRole = (session.user as { role?: string }).role;
    if (existing.seller.userId !== session.user.id && userRole !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const values = validateProductWrite(body, {
      title: existing.title,
      description: existing.description,
      price: Number(existing.price),
      discountPrice: existing.discountPrice !== null ? Number(existing.discountPrice) : null,
      stock: existing.stock,
      categoryId: existing.categoryId,
      skinType: existing.skinType,
      skinConcerns: existing.skinConcerns,
      ingredients: existing.ingredients,
      usageInstructions: existing.usageInstructions,
      status: existing.status,
    });

    if (values.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: values.categoryId },
        select: { id: true, isActive: true },
      });
      if (!category || !category.isActive) {
        return NextResponse.json({ error: "Invalid category." }, { status: 400 });
      }
    }

    // Determine new status — automatically sync OUT_OF_STOCK with stock quantity
    let newStatus: string = values.status;
    if (values.stock === 0) {
      newStatus = "OUT_OF_STOCK";
    } else if (values.status === "OUT_OF_STOCK" && body?.status === undefined) {
      newStatus = existing.seller.isVerified || userRole === "admin" ? "ACTIVE" : "DRAFT";
    }

    if (newStatus === "ACTIVE" && !existing.seller.isVerified && userRole !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Unverified sellers cannot publish active products" },
        { status: 403 },
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: existing.id },
        data: {
          title: values.title,
          description: values.description,
          price: values.price,
          discountPrice: values.discountPrice,
          stock: values.stock,
          categoryId: values.categoryId,
          skinType: values.skinType,
          skinConcerns: values.skinConcerns,
          ingredients: values.ingredients,
          usageInstructions: values.usageInstructions,
          status: newStatus,
          publishedAt:
            newStatus === "ACTIVE" && existing.status !== "ACTIVE"
              ? new Date()
              : existing.publishedAt,
        },
      });

      if (values.images !== undefined) {
        await tx.productImage.deleteMany({ where: { productId: existing.id } });
        if (values.images.length > 0) {
          await tx.productImage.createMany({
            data: values.images.map((url, index) => ({
              productId: existing.id,
              url,
              isPrimary: index === 0,
              sortOrder: index,
            })),
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: existing.id },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          category: true,
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof ProductValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Error updating product:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slug } = await params;
    const existing = await prisma.product.findFirst({
      where: { OR: [{ slug }, { id: slug }], deletedAt: null },
      include: { seller: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const userRole = (session.user as { role?: string }).role;
    if (existing.seller.userId !== session.user.id && userRole !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Soft delete / archive — preserves order history
    await prisma.product.update({
      where: { id: existing.id },
      data: {
        status: "ARCHIVED",
        deletedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, message: "Product archived successfully" });
  } catch (error) {
    console.error("Error archiving product:", error);
    return NextResponse.json({ error: "Failed to archive product" }, { status: 500 });
  }
}
