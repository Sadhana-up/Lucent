import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { PUBLIC_PRODUCT_WHERE, PUBLIC_SELLER_WHERE } from "@/lib/visibility";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/shop"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/shops"), lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: absoluteUrl("/returns"), lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/privacy"), lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/terms"), lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/download"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  try {
    const [products, shops] = await Promise.all([
      prisma.product.findMany({
        where: PUBLIC_PRODUCT_WHERE,
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 5000,
      }),
      prisma.sellerProfile.findMany({
        where: PUBLIC_SELLER_WHERE,
        select: { storeSlug: true, updatedAt: true },
        take: 1000,
      }),
    ]);

    return [
      ...staticRoutes,
      ...products.map((product) => ({
        url: absoluteUrl(`/shop/${product.slug}`),
        lastModified: product.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
      ...shops.map((shop) => ({
        url: absoluteUrl(`/shops/${shop.storeSlug}`),
        lastModified: shop.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.75,
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
