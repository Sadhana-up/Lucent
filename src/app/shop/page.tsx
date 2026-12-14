import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PRODUCT_WHERE } from "@/lib/visibility";
import { ShopCatalogClient } from "@/components/shop-catalog-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Formulations",
  description:
    "Browse verified cleansers, serums, moisturizers, and sunscreens filtered by skin type, concern, and active ingredients.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage() {
  const [categories, initialProductsRaw, total] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.product.findMany({
      where: PUBLIC_PRODUCT_WHERE,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 2 },
        category: { select: { id: true, name: true, slug: true } },
        seller: {
          select: { storeName: true, storeSlug: true, logo: true, isVerified: true },
        },
        reviews: { select: { rating: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
    prisma.product.count({ where: PUBLIC_PRODUCT_WHERE }),
  ]);

  const initialProducts = initialProductsRaw.map((p) => {
    const sum = p.reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      price: Number(p.price),
      discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
      stock: p.stock,
      skinType: p.skinType,
      skinConcerns: p.skinConcerns,
      status: p.status,
      images: p.images.map((i) => ({ url: i.url, isPrimary: i.isPrimary, altText: i.altText })),
      category: p.category,
      seller: p.seller,
      avgRating: p.reviews.length > 0 ? parseFloat((sum / p.reviews.length).toFixed(1)) : null,
      reviewCount: p.reviews.length,
    };
  });

  return (
    <ShopCatalogClient
      categories={categories}
      initialProducts={initialProducts}
      initialTotal={total}
    />
  );
}
