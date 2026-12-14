import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ShopDetailClient } from "@/components/shop-detail-client";
import { SITE_NAME } from "@/lib/site";

type RouteParams = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params;
  const shop = await prisma.sellerProfile.findUnique({
    where: { storeSlug: slug },
    select: { storeName: true, storeSlug: true, bio: true, isVerified: true, logo: true },
  });

  if (!shop) {
    return { title: "Apothecary Not Found", robots: { index: false, follow: false } };
  }

  return {
    title: shop.storeName,
    description:
      shop.bio || `Browse botanical formulations from ${shop.storeName} on ${SITE_NAME}.`,
    alternates: { canonical: `/shops/${shop.storeSlug}` },
    robots: shop.isVerified ? undefined : { index: false, follow: false },
    openGraph: {
      type: "website",
      title: `${shop.storeName} — ${SITE_NAME}`,
      description:
        shop.bio || `Browse botanical formulations from ${shop.storeName} on ${SITE_NAME}.`,
      url: `/shops/${shop.storeSlug}`,
      images: shop.logo ? [{ url: shop.logo }] : undefined,
    },
  };
}

export default async function ShopDetailPage({ params }: RouteParams) {
  const { slug } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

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
      products: {
        where: { status: "ACTIVE", deletedAt: null },
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
          category: { select: { id: true, name: true, slug: true } },
          reviews: { select: { rating: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!shop) {
    notFound();
  }

  const isOwner = Boolean(session?.user && shop.userId === session.user.id);
  const isAdmin = session?.user?.role?.toUpperCase() === "ADMIN";
  if (!shop.isVerified && !isOwner && !isAdmin) {
    notFound();
  }

  const totalReviews = shop.products.reduce((acc, p) => acc + p.reviews.length, 0);
  const sumRatings = shop.products.reduce(
    (acc, p) => acc + p.reviews.reduce((sum, r) => sum + r.rating, 0),
    0,
  );
  const formattedProducts = shop.products.map((p) => {
    const pTotal = p.reviews.reduce((acc, r) => acc + r.rating, 0);
    const pAvg =
      p.reviews.length > 0 ? Number((pTotal / p.reviews.length).toFixed(1)) : null;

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
      images: p.images.map((img) => ({
        url: img.url,
        isPrimary: img.isPrimary,
        altText: img.altText,
      })),
      category: p.category,
      seller: {
        storeName: shop.storeName,
        storeSlug: shop.storeSlug,
        logo: shop.logo,
        isVerified: shop.isVerified,
      },
      avgRating: pAvg,
      reviewCount: p.reviews.length,
    };
  });

  const storeAvgRating =
    totalReviews > 0 ? Number((sumRatings / totalReviews).toFixed(1)) : null;

  return (
    <ShopDetailClient
      shop={{
        id: shop.id,
        storeName: shop.storeName,
        storeSlug: shop.storeSlug,
        bio: shop.bio,
        logo: shop.logo,
        banner: shop.banner,
        phone: shop.phone,
        isVerified: shop.isVerified,
        totalProducts: formattedProducts.length,
        avgRating: storeAvgRating,
        totalReviews,
        products: formattedProducts,
      }}
      isPreview={!shop.isVerified}
    />
  );
}
