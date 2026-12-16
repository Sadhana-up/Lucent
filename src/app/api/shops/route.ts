import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const sort = searchParams.get("sort") || "featured";

    // Public directory only lists admin-verified apothecaries so storefront,
    // shops directory, cart, and checkout share one verification boundary.
    const where: Record<string, unknown> = {
      isVerified: true,
    };

    if (category) {
      where.products = {
        some: {
          status: "ACTIVE",
          deletedAt: null,
          category: { slug: category },
        },
      };
    }

    if (search) {
      where.OR = [
        { storeName: { contains: search, mode: "insensitive" } },
        { bio: { contains: search, mode: "insensitive" } },
        {
          products: {
            some: {
              status: "ACTIVE",
              deletedAt: null,
              OR: [
                { title: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
                { ingredients: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const orderBy: Record<string, string>[] = [];
    if (sort === "newest") {
      orderBy.push({ createdAt: "desc" });
    } else if (sort === "name") {
      orderBy.push({ storeName: "asc" });
    } else {
      orderBy.push({ verifiedAt: "desc" }, { createdAt: "desc" });
    }

    const shops = await prisma.sellerProfile.findMany({
      where,
      select: {
        id: true,
        storeName: true,
        storeSlug: true,
        bio: true,
        logo: true,
        banner: true,
        isVerified: true,
        verifiedAt: true,
        createdAt: true,
        _count: {
          select: {
            products: { where: { status: "ACTIVE", deletedAt: null } },
          },
        },
        products: {
          where: { status: "ACTIVE", deletedAt: null },
          select: {
            id: true,
            title: true,
            slug: true,
            price: true,
            discountPrice: true,
            images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
            category: { select: { id: true, name: true, slug: true } },
            reviews: { select: { rating: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy,
    });

    const formatted = shops.map((shop) => {
      let totalReviews = 0;
      let sumRatings = 0;
      const categoryMap = new Map<string, { id: string; name: string; slug: string }>();

      for (const product of shop.products) {
        if (product.category && !categoryMap.has(product.category.slug)) {
          categoryMap.set(product.category.slug, product.category);
        }
        for (const review of product.reviews) {
          totalReviews += 1;
          sumRatings += review.rating;
        }
      }

      const avgRating =
        totalReviews > 0 ? parseFloat((sumRatings / totalReviews).toFixed(1)) : null;

      return {
        id: shop.id,
        storeName: shop.storeName,
        storeSlug: shop.storeSlug,
        bio: shop.bio,
        logo: shop.logo,
        banner: shop.banner,
        isVerified: shop.isVerified,
        verifiedAt: shop.verifiedAt,
        _count: shop._count,
        avgRating,
        totalReviews,
        categories: Array.from(categoryMap.values()),
        products: shop.products.slice(0, 4).map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          price: Number(p.price),
          discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
          images: p.images,
          category: p.category,
        })),
      };
    });

    if (sort === "products") {
      formatted.sort((a, b) => (b._count?.products || 0) - (a._count?.products || 0));
    }

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("Error fetching shops:", error);
    return NextResponse.json({ error: "Failed to fetch shops" }, { status: 500 });
  }
}
