import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { hasVerifiedPurchase } from "@/lib/purchase";
import { PUBLIC_PRODUCT_WHERE } from "@/lib/visibility";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { ProductDetailClient } from "@/components/product-detail-client";

type RouteParams = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, deletedAt: null },
    select: {
      title: true,
      slug: true,
      description: true,
      status: true,
      seller: { select: { isVerified: true, storeName: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
    },
  });

  if (!product) {
    return {
      title: "Formulation Not Found",
      robots: { index: false, follow: false },
    };
  }

  const isPublic = product.status === "ACTIVE" && Boolean(product.seller?.isVerified);
  const summary =
    product.description.length > 155
      ? `${product.description.slice(0, 152)}...`
      : product.description;

  return {
    title: product.title,
    description: summary,
    alternates: { canonical: `/shop/${product.slug}` },
    robots: isPublic ? undefined : { index: false, follow: false },
    openGraph: {
      type: "website",
      title: `${product.title} — ${SITE_NAME}`,
      description: summary,
      url: `/shop/${product.slug}`,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: RouteParams) {
  const { slug } = await params;

  const product = await prisma.product.findFirst({
    where: { slug, deletedAt: null },
    include: {
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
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
        select: {
          id: true,
          rating: true,
          comment: true,
          isVerified: true,
          createdAt: true,
          user: { select: { name: true, image: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product || !product.seller) {
    notFound();
  }

  const session = await auth.api.getSession({ headers: await headers() });
  const isPublic = product.status === "ACTIVE" && product.seller.isVerified;
  const isOwnerOrAdmin =
    Boolean(session?.user) &&
    (session!.user.id === product.seller.userId ||
      session!.user.role?.toUpperCase() === "ADMIN");

  if (!isPublic && !isOwnerOrAdmin) {
    notFound();
  }

  if (session?.user && isPublic) {
    try {
      await prisma.recentlyViewed.upsert({
        where: {
          userId_productId: {
            userId: session.user.id,
            productId: product.id,
          },
        },
        update: { viewedAt: new Date() },
        create: {
          userId: session.user.id,
          productId: product.id,
        },
      });
    } catch {
      // Recently-viewed tracking is non-blocking
    }
  }

  let hasPurchased = false;
  let myReviewRaw: {
    id: string;
    rating: number;
    comment: string | null;
    isVerified: boolean;
    createdAt: Date;
    user: { name: string; image: string | null };
  } | null = null;

  if (session?.user) {
    [hasPurchased, myReviewRaw] = await Promise.all([
      hasVerifiedPurchase(session.user.id, product.id),
      prisma.review.findFirst({
        where: { productId: product.id, userId: session.user.id },
        select: {
          id: true,
          rating: true,
          comment: true,
          isVerified: true,
          createdAt: true,
          user: { select: { name: true, image: true } },
        },
      }),
    ]);
  }

  const relatedRaw = await prisma.product.findMany({
    where: {
      ...PUBLIC_PRODUCT_WHERE,
      id: { not: product.id },
      ...(product.categoryId ? { categoryId: product.categoryId } : {}),
    },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
      category: { select: { name: true } },
      seller: {
        select: { storeName: true, storeSlug: true, logo: true, isVerified: true },
      },
      reviews: { select: { rating: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 4,
  });

  const relatedProducts = relatedRaw.map((item) => {
    const count = item.reviews.length;
    const avg =
      count > 0
        ? Number(
            (item.reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1),
          )
        : null;
    return {
      id: item.id,
      title: item.title,
      slug: item.slug,
      description: item.description,
      price: Number(item.price),
      discountPrice: item.discountPrice !== null ? Number(item.discountPrice) : null,
      stock: item.stock,
      skinType: item.skinType,
      skinConcerns: item.skinConcerns,
      status: item.status,
      images: item.images,
      category: item.category,
      seller: item.seller,
      avgRating: avg,
      reviewCount: count,
    };
  });

  const reviewCount = product.reviews.length;
  const avgRating =
    reviewCount > 0
      ? Number(
          (
            product.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
          ).toFixed(1),
        )
      : null;

  const numericPrice = Number(product.price);
  const numericDiscountPrice =
    product.discountPrice !== null ? Number(product.discountPrice) : null;
  const effectivePrice =
    numericDiscountPrice !== null &&
    numericDiscountPrice > 0 &&
    numericDiscountPrice < numericPrice
      ? numericDiscountPrice
      : numericPrice;

  const jsonLd = isPublic
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description: product.description,
        image: product.images.map((img) =>
          img.url.startsWith("http") ? img.url : absoluteUrl(img.url),
        ),
        brand: {
          "@type": "Brand",
          name: product.seller.storeName,
        },
        offers: {
          "@type": "Offer",
          url: absoluteUrl(`/shop/${product.slug}`),
          priceCurrency: "NPR",
          price: effectivePrice,
          availability:
            product.stock > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        },
        ...(avgRating !== null && reviewCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: avgRating,
                reviewCount,
              },
            }
          : {}),
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ProductDetailClient
        product={{
          id: product.id,
          title: product.title,
          slug: product.slug,
          brand: null,
          description: product.description,
          price: numericPrice,
          discountPrice: numericDiscountPrice,
          stock: product.stock,
          skinType: product.skinType,
          skinConcerns: product.skinConcerns,
          ingredients: product.ingredients,
          usageInstructions: product.usageInstructions,
          status: product.status,
          images: product.images.map((img) => ({
            id: img.id,
            url: img.url,
            altText: img.altText,
            isPrimary: img.isPrimary,
          })),
          category: product.category,
          seller: {
            id: product.seller.id,
            storeName: product.seller.storeName,
            storeSlug: product.seller.storeSlug,
            logo: product.seller.logo,
            bio: product.seller.bio,
            isVerified: product.seller.isVerified,
          },
        }}
        initialReviews={product.reviews.map((rev) => ({
          id: rev.id,
          rating: rev.rating,
          comment: rev.comment,
          isVerified: rev.isVerified,
          createdAt: rev.createdAt.toISOString(),
          user: {
            name: rev.user?.name || "Customer",
            image: rev.user?.image || null,
          },
        }))}
        initialAvgRating={avgRating}
        initialReviewCount={reviewCount}
        initialEligibility={{
          signedIn: Boolean(session?.user),
          canReview: hasPurchased,
          hasPurchased,
          hasReviewed: Boolean(myReviewRaw),
          myReview: myReviewRaw
            ? {
                id: myReviewRaw.id,
                rating: myReviewRaw.rating,
                comment: myReviewRaw.comment,
                isVerified: myReviewRaw.isVerified,
                createdAt: myReviewRaw.createdAt.toISOString(),
                user: {
                  name: myReviewRaw.user?.name || "Customer",
                  image: myReviewRaw.user?.image || null,
                },
              }
            : null,
        }}
        relatedProducts={relatedProducts}
        isPreview={!isPublic}
      />
    </>
  );
}
