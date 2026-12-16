import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const session = await auth.api.getSession({ headers: request.headers });
    const userRole = (session?.user as { role?: string } | undefined)?.role;

    const shop = await prisma.sellerProfile.findUnique({
      where: { storeSlug: slug },
      select: {
        id: true,
        userId: true,
        storeName: true,
        storeSlug: true,
        bio: true,
        logo: true,
        banner: true,
        phone: true,
        isVerified: true,
        verifiedAt: true,
        createdAt: true,
        products: {
          where: { status: "ACTIVE", deletedAt: null },
          include: {
            images: { orderBy: { sortOrder: "asc" } },
            category: { select: { id: true, name: true, slug: true } },
            reviews: { select: { rating: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const isOwner = Boolean(session?.user && shop.userId === session.user.id);
    const isAdmin = userRole?.toUpperCase() === "ADMIN";
    if (!shop.isVerified && !isOwner && !isAdmin) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    let totalReviews = 0;
    let sumRatings = 0;
    const formattedProducts = shop.products.map((p) => {
      const pTotal = p.reviews.reduce((acc, r) => acc + r.rating, 0);
      const pAvg = p.reviews.length > 0 ? parseFloat((pTotal / p.reviews.length).toFixed(1)) : null;
      if (p.reviews.length > 0) {
        totalReviews += p.reviews.length;
        sumRatings += pTotal;
      }
      return {
        ...p,
        price: Number(p.price),
        discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
        avgRating: pAvg,
        reviewCount: p.reviews.length,
        seller: {
          storeName: shop.storeName,
          storeSlug: shop.storeSlug,
          logo: shop.logo,
          isVerified: shop.isVerified,
        },
      };
    });

    const storeAvgRating =
      totalReviews > 0 ? parseFloat((sumRatings / totalReviews).toFixed(1)) : null;

    const { userId: _userId, ...publicShop } = shop;

    return NextResponse.json({
      ...publicShop,
      products: formattedProducts,
      totalProducts: formattedProducts.length,
      avgRating: storeAvgRating,
      totalReviews,
    });
  } catch (error) {
    console.error("Error fetching shop detail:", error);
    return NextResponse.json({ error: "Failed to fetch shop details" }, { status: 500 });
  }
}
