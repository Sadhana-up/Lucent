"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ProductCard, type ProductCardProps } from "@/components/product-card";
import { StarRating } from "@/components/star-rating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { Breadcrumb } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  formatSkinConcernLabel,
  formatSkinTypeLabel,
  parseSkinConcerns,
} from "@/lib/taxonomy";
import { useWishlistIds } from "@/lib/wishlist-client";
import { cn } from "@/lib/utils";

export interface ProductDetailImage {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
}

export interface ProductDetailReview {
  id: string;
  rating: number;
  comment: string | null;
  isVerified: boolean;
  createdAt: string;
  user: {
    name: string;
    image: string | null;
  };
}

export interface ProductDetailData {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  description: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  skinType: string | null;
  skinConcerns: string | null;
  ingredients: string | null;
  usageInstructions: string | null;
  status: string;
  images: ProductDetailImage[];
  category: { id: string; name: string; slug: string } | null;
  seller: {
    id: string;
    storeName: string;
    storeSlug: string;
    logo: string | null;
    bio: string | null;
    isVerified: boolean;
  };
}

export interface ReviewEligibility {
  signedIn: boolean;
  canReview: boolean;
  hasPurchased: boolean;
  hasReviewed: boolean;
  myReview: ProductDetailReview | null;
}

export function ProductDetailClient({
  product,
  initialReviews,
  initialAvgRating,
  initialReviewCount,
  initialEligibility,
  relatedProducts,
  isPreview,
}: {
  product: ProductDetailData;
  initialReviews: ProductDetailReview[];
  initialAvgRating: number | null;
  initialReviewCount: number;
  initialEligibility: ReviewEligibility;
  relatedProducts: ProductCardProps["product"][];
  isPreview: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { ids, setProductWishlisted } = useWishlistIds();

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);

  const [reviews, setReviews] = useState<ProductDetailReview[]>(initialReviews);
  const [avgRating, setAvgRating] = useState<number | null>(initialAvgRating);
  const [reviewCount, setReviewCount] = useState<number>(initialReviewCount);
  const [eligibility, setEligibility] = useState<ReviewEligibility>(initialEligibility);

  const [ratingInput, setRatingInput] = useState<number>(
    initialEligibility.myReview?.rating ?? 5,
  );
  const [commentInput, setCommentInput] = useState<string>(
    initialEligibility.myReview?.comment ?? "",
  );
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const isWishlisted = ids.has(product.id);
  const maxSelectableQty = Math.min(20, Math.max(1, product.stock));
  const isAvailable =
    product.status === "ACTIVE" &&
    product.seller.isVerified &&
    product.stock > 0;

  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;
  const effectivePrice = hasDiscount ? product.discountPrice! : product.price;
  const savingsPct = hasDiscount
    ? Math.round(((product.price - effectivePrice) / product.price) * 100)
    : 0;

  const galleryImages =
    product.images.length > 0
      ? product.images
      : [{ id: "fallback", url: "/placeholder-product.svg", altText: product.title, isPrimary: true }];

  const currentImage = galleryImages[activeImgIdx] ?? galleryImages[0];
  const currentSrc = failedImages[currentImage.id]
    ? "/placeholder-product.svg"
    : currentImage.url;

  const skinTypeLabel = formatSkinTypeLabel(product.skinType);
  const concernIds = parseSkinConcerns(product.skinConcerns);

  const clampedQuantity = Math.min(Math.max(1, quantity), maxSelectableQty);

  const handleAddToCart = async () => {
    if (!isAvailable || addingToCart) return;
    setAddingToCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: clampedQuantity }),
      });

      if (res.status === 401) {
        router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/shop/${product.slug}`)}`);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Could not add to bag",
          description: data.error || "Please try again.",
        });
        return;
      }

      setJustAdded(true);
      window.dispatchEvent(new Event("cart-updated"));
      toast({
        tone: "success",
        title: "Added to bag",
        description: `${clampedQuantity} x ${product.title}`,
      });
      setTimeout(() => setJustAdded(false), 2200);
    } catch {
      toast({
        tone: "error",
        title: "Network error",
        description: "Unable to update your bag right now.",
      });
    } finally {
      setAddingToCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product.seller.isVerified || product.status !== "ACTIVE" || togglingWishlist) return;
    const nextState = !isWishlisted;
    setTogglingWishlist(true);
    setProductWishlisted(product.id, nextState);

    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.status === 401) {
        setProductWishlisted(product.id, !nextState);
        router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/shop/${product.slug}`)}`);
        return;
      }
      if (!res.ok) {
        setProductWishlisted(product.id, !nextState);
        toast({
          tone: "error",
          title: "Wishlist update failed",
          description: "Please try again.",
        });
        return;
      }
      const data = await res.json().catch(() => null);
      if (typeof data?.wishlisted === "boolean") {
        setProductWishlisted(product.id, data.wishlisted);
      }
      toast({
        tone: "success",
        title: nextState ? "Saved to wishlist" : "Removed from wishlist",
      });
    } catch {
      setProductWishlisted(product.id, !nextState);
      toast({
        tone: "error",
        title: "Wishlist update failed",
        description: "Please check your connection.",
      });
    } finally {
      setTogglingWishlist(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReview) return;
    setReviewError(null);
    setSubmittingReview(true);

    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: ratingInput,
          comment: commentInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReviewError(data.error || "Unable to save review.");
        return;
      }

      // Re-fetch aggregate & eligibility cleanly from canonical endpoint
      const refreshRes = await fetch(`/api/products/${product.slug}/reviews`);
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        setReviews(refreshed.reviews ?? []);
        setAvgRating(refreshed.avgRating ?? null);
        setReviewCount(refreshed.reviewCount ?? 0);
        setEligibility((prev) => ({
          ...prev,
          canReview: refreshed.eligibility?.canReview ?? prev.canReview,
          hasPurchased: refreshed.eligibility?.hasPurchased ?? prev.hasPurchased,
          hasReviewed: refreshed.eligibility?.hasReviewed ?? true,
          myReview: refreshed.eligibility?.myReview ?? prev.myReview,
        }));
      }

      toast({
        tone: "success",
        title: eligibility.hasReviewed ? "Review updated" : "Review published",
        description: "Thank you for verifying this formulation.",
      });
    } catch {
      setReviewError("Network error while saving your review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const breadcrumbItems = [
    { label: "Shop", href: "/shop" },
    ...(product.category
      ? [
          {
            label: product.category.name,
            href: `/shop?category=${encodeURIComponent(product.category.slug)}`,
          },
        ]
      : []),
    { label: product.title },
  ];

  const aiConsultUrl = `/chat?prompt=${encodeURIComponent(
    `Can you advise if "${product.title}" fits my skin profile and where it fits in an AM/PM routine?`,
  )}`;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-10 sm:pb-16 lg:px-8">
        {isPreview && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-warning-fg/25 bg-status-warning-bg px-4 py-3 text-sm text-status-warning-fg"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Studio Preview:</strong> This listing is currently hidden from public shoppers until it is active and lab-verified.
              </span>
            </div>
            <Link
              href="/seller/products"
              className="text-xs font-semibold underline underline-offset-4 hover:opacity-80"
            >
              Manage in Seller Hub
            </Link>
          </div>
        )}

        <Breadcrumb items={breadcrumbItems} className="mb-6" />

        {/* Gallery + Buy Box */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Gallery */}
          <section aria-label="Product images" className="lg:col-span-6 space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-muted aspect-square sm:aspect-[4/5]">
              <img
                src={currentSrc}
                alt={currentImage.altText || `${product.title} image ${activeImgIdx + 1}`}
                className="h-full w-full object-cover"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentImage.id]: true }))
                }
              />

              {hasDiscount && (
                <Badge variant="success" className="absolute left-3.5 top-3.5 shadow-xs">
                  Save {savingsPct}%
                </Badge>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImgIdx((prev) =>
                        prev === 0 ? galleryImages.length - 1 : prev - 1,
                      )
                    }
                    className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-card cursor-pointer"
                  >
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveImgIdx((prev) => (prev + 1) % galleryImages.length)
                    }
                    className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-card cursor-pointer"
                  >
                    <ChevronRight className="size-5" aria-hidden="true" />
                  </button>
                  <span className="absolute bottom-3.5 right-3.5 rounded-full bg-card/90 px-2.5 py-1 text-xs font-medium text-foreground tabular-nums backdrop-blur-sm border border-border">
                    {activeImgIdx + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => {
                  const thumbSrc = failedImages[img.id]
                    ? "/placeholder-product.svg"
                    : img.url;
                  const active = idx === activeImgIdx;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImgIdx(idx)}
                      aria-label={`View image ${idx + 1} of ${galleryImages.length}`}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "relative size-16 sm:size-20 shrink-0 overflow-hidden rounded-xl border bg-muted transition-all cursor-pointer",
                        active
                          ? "border-primary ring-2 ring-primary/25"
                          : "border-border opacity-75 hover:opacity-100",
                      )}
                    >
                      <img
                        src={thumbSrc}
                        alt=""
                        className="h-full w-full object-cover"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [img.id]: true }))
                        }
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Buy Box */}
          <section className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {product.category && (
                  <Link
                    href={`/shop?category=${encodeURIComponent(product.category.slug)}`}
                    className="rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-text-secondary hover:border-primary/40 hover:text-primary transition-colors"
                  >
                    {product.category.name}
                  </Link>
                )}
                {product.brand && (
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {product.brand}
                  </span>
                )}
                <StatusBadge
                  domain="verification"
                  status={product.seller.isVerified ? "VERIFIED" : "PENDING"}
                />
              </div>

              <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl leading-[1.15]">
                {product.title}
              </h1>

              {/* Seller + Rating row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text-secondary">
                {product.seller.isVerified ? (
                  <Link
                    href={`/shops/${product.seller.storeSlug}`}
                    className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors"
                  >
                    <Store className="size-4 text-primary" aria-hidden="true" />
                    <span>{product.seller.storeName}</span>
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Store className="size-4 text-text-muted" aria-hidden="true" />
                    <span>{product.seller.storeName}</span>
                  </span>
                )}

                <span className="text-border-strong" aria-hidden="true">
                  •
                </span>

                <a
                  href="#reviews"
                  className="inline-flex items-center gap-2 hover:text-foreground transition-colors"
                >
                  {avgRating !== null && reviewCount > 0 ? (
                    <>
                      <StarRating rating={avgRating} size={15} />
                      <span className="font-semibold text-foreground tabular-nums">
                        {avgRating.toFixed(1)}
                      </span>
                      <span className="text-xs text-text-muted tabular-nums">
                        ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-text-muted">
                      No reviews yet
                    </span>
                  )}
                </a>
              </div>
            </div>

            {/* Price & Availability Panel */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {formatCurrency(effectivePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-base text-text-muted line-through tabular-nums">
                      {formatCurrency(product.price)}
                    </span>
                    <Badge variant="success">
                      Save {formatCurrency(product.price - effectivePrice)}
                    </Badge>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs font-medium">
                {!product.seller.isVerified || product.status !== "ACTIVE" ? (
                  <span className="inline-flex items-center gap-1.5 text-status-warning-fg">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                    Not currently available for purchase
                  </span>
                ) : product.stock <= 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-status-danger-fg">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                    Out of stock
                  </span>
                ) : product.stock <= 5 ? (
                  <span className="inline-flex items-center gap-1.5 text-status-warning-fg tabular-nums">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    Low stock — only {product.stock} left
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-primary tabular-nums">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    In stock ({product.stock} available)
                  </span>
                )}
              </div>
            </div>

            {/* Editorial Description */}
            <p className="text-sm sm:text-base leading-relaxed text-text-secondary whitespace-pre-line">
              {product.description}
            </p>

            {/* Skin Profile & Concerns */}
            {(skinTypeLabel || concernIds.length > 0) && (
              <div className="space-y-3 rounded-2xl border border-border bg-muted/45 p-4">
                {skinTypeLabel && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold uppercase tracking-wider text-text-muted">
                      Best For
                    </span>
                    <span className="font-semibold text-foreground">{skinTypeLabel}</span>
                  </div>
                )}
                {concernIds.length > 0 && (
                  <div>
                    <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-text-muted">
                      Target Skin Concerns
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {concernIds.map((cid) => (
                        <Link
                          key={cid}
                          href={`/shop?concern=${encodeURIComponent(cid)}`}
                          className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          {formatSkinConcernLabel(cid, true)}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Primary Purchase Controls */}
            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex items-center rounded-xl border border-border bg-card p-0.5"
                  role="group"
                  aria-label="Quantity"
                >
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={!isAvailable || clampedQuantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="inline-flex size-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="size-4" aria-hidden="true" />
                  </button>
                  <span
                    className="min-w-10 px-2 text-center text-sm font-semibold text-foreground tabular-nums"
                    aria-live="polite"
                  >
                    {clampedQuantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={!isAvailable || clampedQuantity >= maxSelectableQty}
                    onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                    className="inline-flex size-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={!isAvailable}
                  loading={addingToCart}
                  onClick={handleAddToCart}
                  className="flex-1 min-w-[180px]"
                >
                  {justAdded ? (
                    <>
                      <Check className="size-4" aria-hidden="true" />
                      Added to Bag
                    </>
                  ) : !isAvailable ? (
                    "Unavailable"
                  ) : (
                    <>
                      <ShoppingBag className="size-4" aria-hidden="true" />
                      Add to Bag · {formatCurrency(effectivePrice * clampedQuantity)}
                    </>
                  )}
                </Button>

                {product.seller.isVerified && product.status === "ACTIVE" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    onClick={handleToggleWishlist}
                    disabled={togglingWishlist}
                    aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
                    aria-pressed={isWishlisted}
                  >
                    <Heart
                      className={cn(
                        "size-5",
                        isWishlisted ? "fill-primary text-primary" : "text-text-secondary",
                      )}
                      aria-hidden="true"
                    />
                  </Button>
                )}
              </div>

              {justAdded && (
                <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs">
                  <span className="font-medium text-foreground">
                    Formulation added to your bag.
                  </span>
                  <Link
                    href="/shop/cart"
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    View Bag
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              <Button
                href={aiConsultUrl}
                variant="outline"
                size="default"
                className="w-full border-ai/25 bg-ai-surface/60 text-ai hover:bg-ai-surface"
              >
                <ConsultIcon className="size-4" aria-hidden="true" />
                Ask Lucent AI if this fits your skin routine
              </Button>
            </div>

            {/* Delivery & Trust Card */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5 text-xs text-text-secondary">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  {product.seller.isVerified
                    ? `Fulfilled by ${product.seller.storeName}, a Lucent-verified apothecary.`
                    : `Listed by ${product.seller.storeName} (verification pending).`}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  Pay via Cash on Delivery — standard shipping is included on launch orders.{" "}
                  <Link href="/returns" className="font-semibold text-primary hover:underline">
                    View returns policy
                  </Link>
                </span>
              </div>
            </div>

            {/* Structured Formulation Accordions */}
            {(product.ingredients || product.usageInstructions) && (
              <div className="divide-y divide-border rounded-2xl border border-border bg-card">
                {product.ingredients && (
                  <details open className="group p-4 sm:p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground">
                      <span className="inline-flex items-center gap-2">
                        <FlaskConical className="size-4 text-primary" aria-hidden="true" />
                        Key Actives &amp; Ingredients (INCI)
                      </span>
                      <ChevronDown
                        className="size-4 text-text-muted transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-text-secondary whitespace-pre-line">
                      {product.ingredients}
                    </p>
                  </details>
                )}

                {product.usageInstructions && (
                  <details open={!product.ingredients} className="group p-4 sm:p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground">
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                        How to Use
                      </span>
                      <ChevronDown
                        className="size-4 text-text-muted transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-text-secondary whitespace-pre-line">
                      {product.usageInstructions}
                    </p>
                  </details>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Reviews Section */}
        <section id="reviews" aria-labelledby="reviews-heading" className="mt-14 border-t border-border pt-10 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-widest text-primary">
                Verified Buyer Feedback
              </p>
              <h2
                id="reviews-heading"
                className="mt-1 font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Customer Reviews
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              {avgRating !== null && reviewCount > 0 ? (
                <>
                  <StarRating rating={avgRating} size={18} />
                  <span className="text-base font-bold text-foreground tabular-nums">
                    {avgRating.toFixed(1)}
                  </span>
                  <span className="text-xs text-text-muted tabular-nums">
                    ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                  </span>
                </>
              ) : (
                <span className="text-sm text-text-muted">No reviews yet</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Eligibility-Gated Review Submission Card */}
            <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-6 h-fit">
              <h3 className="text-base font-semibold text-foreground">
                {eligibility.hasReviewed ? "Update your review" : "Write a review"}
              </h3>

              {!eligibility.signedIn ? (
                <div className="mt-3 space-y-4">
                  <p className="text-sm leading-relaxed text-text-secondary">
                    Sign in with your Lucent account to verify purchase eligibility and share feedback.
                  </p>
                  <Button
                    href={`/sign-in?callbackUrl=${encodeURIComponent(`/shop/${product.slug}`)}`}
                    variant="outline"
                    className="w-full"
                  >
                    Sign in to review
                  </Button>
                </div>
              ) : !eligibility.canReview ? (
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  Only verified buyers with a paid, non-cancelled order for this formulation can publish a review.
                </p>
              ) : (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-foreground">
                      Your Rating
                    </span>
                    <StarRating
                      interactive
                      rating={ratingInput}
                      size={22}
                      onRate={setRatingInput}
                      label="Product rating"
                    />
                  </div>

                  <Field label="Comment" hint="Optional — describe texture, absorption, or barrier feel.">
                    {({ id, describedBy }) => (
                      <Textarea
                        id={id}
                        aria-describedby={describedBy}
                        rows={4}
                        maxLength={2000}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="How did this work with your skin type and routine?"
                      />
                    )}
                  </Field>

                  {reviewError && (
                    <p role="alert" className="text-xs font-medium text-status-danger-fg">
                      {reviewError}
                    </p>
                  )}

                  <Button type="submit" loading={submittingReview} className="w-full">
                    {eligibility.hasReviewed ? "Save updated review" : "Publish verified review"}
                  </Button>
                </form>
              )}
            </div>

            {/* Reviews Feed */}
            <div className="lg:col-span-8 space-y-3">
              {reviews.length > 0 ? (
                reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-2xl border border-border bg-card p-5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {rev.user.image ? (
                          <img
                            src={rev.user.image}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="size-8 rounded-full border border-border object-cover"
                          />
                        ) : (
                          <div className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                            {rev.user.name?.[0]?.toUpperCase() || "L"}
                          </div>
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {rev.user.name || "Customer"}
                            </span>
                            {rev.isVerified && (
                              <Badge variant="success">Verified Buyer</Badge>
                            )}
                          </div>
                          <p className="text-xs text-text-muted">
                            {formatDate(rev.createdAt)}
                          </p>
                        </div>
                      </div>

                      <StarRating rating={rev.rating} size={14} />
                    </div>

                    {rev.comment && (
                      <p className="text-sm leading-relaxed text-text-secondary">
                        {rev.comment}
                      </p>
                    )}
                  </article>
                ))
              ) : (
                <div className="rounded-2xl border border-border bg-card p-8 text-center">
                  <p className="text-sm text-text-secondary">
                    No customer reviews yet for this formulation.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Related Formulations */}
        {relatedProducts.length > 0 && (
          <section aria-labelledby="related-heading" className="mt-14 border-t border-border pt-10 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-medium uppercase tracking-widest text-primary">
                  Continue Exploring
                </p>
                <h2
                  id="related-heading"
                  className="mt-1 font-serif text-2xl font-semibold tracking-tight text-foreground"
                >
                  Complementary Formulations
                </h2>
              </div>
              <Button href="/shop" variant="ghost" size="sm">
                View catalog
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Mobile Quick Buy Bar */}
      {isAvailable && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-md sm:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div>
              <p className="text-xs text-text-muted line-clamp-1">{product.title}</p>
              <p className="text-base font-bold text-foreground tabular-nums">
                {formatCurrency(effectivePrice * clampedQuantity)}
              </p>
            </div>
            <Button
              type="button"
              size="default"
              loading={addingToCart}
              onClick={handleAddToCart}
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              {justAdded ? "Added" : "Add to Bag"}
            </Button>
          </div>
        </div>
      )}

      <StoreFooter />
    </div>
  );
}
