import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { PUBLIC_SELLER_WHERE } from "@/lib/visibility";
import { ShopsDirectoryClient, type DirectoryShop } from "@/components/shops-directory-client";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Botanical Labs & Apothecaries",
  description:
    "Explore verified skincare apothecaries and small-batch cosmetic formulators on Lucent.",
  alternates: { canonical: "/shops" },
  openGraph: {
    type: "website",
    title: `Botanical Labs & Apothecaries — ${SITE_NAME}`,
    description:
      "Explore verified skincare apothecaries and small-batch cosmetic formulators on Lucent.",
    url: "/shops",
  },
};

export default async function ShopsDirectoryPage() {
  const [shopsRaw, categoriesRaw] = await Promise.all([
    prisma.sellerProfile.findMany({
      where: PUBLIC_SELLER_WHERE,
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
            images: {
              take: 1,
              orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
              select: { url: true },
            },
            category: { select: { id: true, name: true, slug: true } },
            reviews: { select: { rating: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [{ verifiedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  const initialShops: DirectoryShop[] = shopsRaw.map((shop) => {
    let totalReviews = 0;
    let sumRatings = 0;
    const catMap = new Map<string, { id: string; name: string; slug: string }>();

    for (const prod of shop.products) {
      if (prod.category && !catMap.has(prod.category.slug)) {
        catMap.set(prod.category.slug, prod.category);
      }
      for (const rev of prod.reviews) {
        totalReviews += 1;
        sumRatings += rev.rating;
      }
    }

    return {
      id: shop.id,
      storeName: shop.storeName,
      storeSlug: shop.storeSlug,
      bio: shop.bio,
      logo: shop.logo,
      banner: shop.banner,
      isVerified: shop.isVerified,
      verifiedAt: shop.verifiedAt ? shop.verifiedAt.toISOString() : null,
      createdAt: shop.createdAt.toISOString(),
      avgRating:
        totalReviews > 0 ? Number((sumRatings / totalReviews).toFixed(1)) : null,
      totalReviews,
      _count: shop._count,
      categories: Array.from(catMap.values()),
      products: shop.products.slice(0, 3).map((p) => ({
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

  return <ShopsDirectoryClient initialShops={initialShops} categories={categoriesRaw} />;
}
