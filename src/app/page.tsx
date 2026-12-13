import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PRODUCT_WHERE, PUBLIC_SELLER_WHERE } from "@/lib/visibility";
import { HomeClient } from "@/components/home-client";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: SITE_TITLE,
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

export default async function HomePage() {
  const [productsRaw, verifiedShopsRaw] = await Promise.all([
    prisma.product.findMany({
      where: PUBLIC_PRODUCT_WHERE,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 2 },
        category: { select: { name: true } },
        seller: {
          select: { storeName: true, storeSlug: true, logo: true, isVerified: true },
        },
        reviews: { select: { rating: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 12,
    }),
    prisma.sellerProfile.findMany({
      where: PUBLIC_SELLER_WHERE,
      select: {
        id: true,
        storeName: true,
        storeSlug: true,
        bio: true,
        logo: true,
        _count: {
          select: { products: { where: { status: "ACTIVE", deletedAt: null } } },
        },
      },
      orderBy: [{ verifiedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
  ]);

  const allProducts = productsRaw.map((p) => {
    const total = p.reviews.reduce((sum, r) => sum + r.rating, 0);
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      price: Number(p.price),
      discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
      stock: p.stock,
      status: p.status,
      images: p.images.map((img) => ({ url: img.url, isPrimary: img.isPrimary, altText: img.altText })),
      category: p.category,
      seller: p.seller,
      avgRating: p.reviews.length > 0 ? parseFloat((total / p.reviews.length).toFixed(1)) : null,
      reviewCount: p.reviews.length,
    };
  });

  const featuredProducts = allProducts.slice(0, 4);
  const dailyEssentials =
    allProducts.length > 4
      ? [...allProducts.slice(4), ...allProducts.slice(0, 4)].slice(0, 9)
      : allProducts.slice(0, 9);

  const verifiedShops = verifiedShopsRaw.map((s) => ({
    id: s.id,
    storeName: s.storeName,
    storeSlug: s.storeSlug,
    bio: s.bio,
    logo: s.logo,
    productCount: s._count.products,
  }));

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.jpeg"),
    description: SITE_DESCRIPTION,
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <HomeClient
        featuredProducts={featuredProducts}
        dailyEssentials={dailyEssentials}
        verifiedShops={verifiedShops}
      />
    </>
  );
}
