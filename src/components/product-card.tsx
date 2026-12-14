"use client";

import Link from "next/link";
import { useState, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { BadgeCheck, Check, Heart, Loader2, Plus, Store } from "lucide-react";
import { StarRating } from "@/components/star-rating";
import { formatCurrency } from "@/lib/format";
import { useWishlistIds } from "@/lib/wishlist-client";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { EXPO_EASE } from "@/components/motion/primitives";

export interface ProductCardProps {
  product: {
    id: string;
    title: string;
    slug: string;
    description?: string;
    price: number;
    discountPrice?: number | null;
    stock?: number;
    skinType?: string | null;
    skinConcerns?: string | null;
    status: string;
    images: { url: string; isPrimary?: boolean; altText?: string | null }[];
    category?: { name: string } | null;
    seller?: {
      storeName: string;
      storeSlug: string;
      logo?: string | null;
      isVerified?: boolean;
    } | null;
    avgRating?: number | null;
    reviewCount?: number;
  };
  wishlisted?: boolean;
  onWishlistChange?: (productId: string, wishlisted: boolean) => void;
  showQuickAdd?: boolean;
}

export function ProductCard({
  product,
  wishlisted,
  onWishlistChange,
  showQuickAdd = true,
}: ProductCardProps) {
  const { ids, setProductWishlisted } = useWishlistIds();
  const { toast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [addingToBag, setAddingToBag] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const isWishlisted =
    typeof wishlisted === "boolean" ? wishlisted || ids.has(product.id) : ids.has(product.id);

  const primaryObj =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;
  const primaryImage = !imgFailed && primaryObj?.url ? primaryObj.url : "/placeholder-product.svg";

  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;
  const effectivePrice = hasDiscount ? product.discountPrice! : product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const outOfStock = product.status !== "ACTIVE" || (typeof product.stock === "number" && product.stock <= 0);
  const lowStock = !outOfStock && typeof product.stock === "number" && product.stock <= 5;

  const toggleWishlist = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (toggling) return;
    setToggling(true);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        window.location.href = `/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || "Could not update wishlist.");
      }
      const nextState = data?.wishlisted === true;
      setProductWishlisted(product.id, nextState);
      onWishlistChange?.(product.id, nextState);
      toast({
        tone: "success",
        title: nextState ? "Saved to wishlist" : "Removed from wishlist",
        description: product.title,
      });
    } catch (err) {
      toast({
        tone: "error",
        title: "Wishlist update failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setToggling(false);
    }
  };

  const handleQuickAdd = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (addingToBag || outOfStock) return;
    setAddingToBag(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: 1 }),
      });
      if (res.status === 401) {
        window.location.href = `/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not add to bag.");
      }
      try {
        window.dispatchEvent(new Event("cart-updated"));
      } catch {}
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1600);
      toast({
        tone: "success",
        title: "Added to bag",
        description: product.title,
        action: {
          label: "View Bag",
          onClick: () => {
            window.location.href = "/shop/cart";
          },
        },
      });
    } catch (err) {
      toast({
        tone: "error",
        title: "Could not add to bag",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setAddingToBag(false);
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[box-shadow,border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]">
      {/* Media Box */}
      <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-border-light bg-muted">
        <Link href={`/shop/${product.slug}`} className="block size-full" tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={primaryImage}
            alt={primaryObj?.altText || product.title}
            onError={() => setImgFailed(true)}
            className="size-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
          />
        </Link>

        {/* Top-left Status Badge */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {outOfStock ? (
            <span className="rounded-full bg-foreground/90 px-2.5 py-1 text-[11px] font-semibold text-background shadow-xs">
              Out of stock
            </span>
          ) : (
            hasDiscount && (
              <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground shadow-xs">
                Save {discountPct}%
              </span>
            )
          )}
        </div>

        {/* Bottom-left Category Chip */}
        {product.category?.name && (
          <div className="pointer-events-none absolute bottom-2.5 left-3">
            <span className="inline-block rounded-full border border-border/80 bg-card/90 px-2.5 py-0.5 text-[11px] font-medium text-text-secondary backdrop-blur-xs">
              {product.category.name}
            </span>
          </div>
        )}

        {/* Top-right Independent Wishlist Button (44px touch target) */}
        <button
          type="button"
          aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={isWishlisted}
          disabled={toggling}
          onClick={toggleWishlist}
          className={cn(
            "absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full border border-border/80 bg-card/90 backdrop-blur-sm transition-colors hover:border-border-strong cursor-pointer",
            isWishlisted ? "text-rose-500" : "text-text-secondary hover:text-foreground",
          )}
        >
          <motion.span
            key={isWishlisted ? "saved" : "unsaved"}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.2, ease: EXPO_EASE }}
            className="flex items-center justify-center"
          >
            <Heart className="size-4.5" fill={isWishlisted ? "currentColor" : "none"} aria-hidden="true" />
          </motion.span>
        </button>
      </div>

      {/* Product Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-1.5">
          {product.seller && (
            <div className="flex items-center gap-1.5 text-xs text-text-secondary">
              <Store className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <Link
                href={`/shops/${product.seller.storeSlug}`}
                className="truncate font-medium hover:text-primary hover:underline"
              >
                {product.seller.storeName}
              </Link>
              {product.seller.isVerified && (
                <BadgeCheck
                  className="size-3.5 shrink-0 text-primary"
                  aria-label="Verified seller"
                />
              )}
            </div>
          )}

          <h3 className="text-[15px] font-semibold leading-snug text-foreground line-clamp-2 min-h-[2.5rem]">
            <Link
              href={`/shop/${product.slug}`}
              className="hover:text-primary transition-colors"
            >
              {product.title}
            </Link>
          </h3>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <StarRating rating={product.avgRating ?? 0} size={13} />
              <span className="text-xs font-medium text-text-secondary tabular-nums">
                {product.avgRating ? `${product.avgRating.toFixed(1)} (${product.reviewCount ?? 0})` : "New"}
              </span>
            </div>
            {lowStock && (
              <span className="text-[11px] font-semibold text-status-warning-fg">
                Only {product.stock} left
              </span>
            )}
          </div>
        </div>

        {/* Bottom Price & Quick Add */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-light pt-3">
          <div className="min-w-0">
            <p className="text-base font-bold tabular-nums whitespace-nowrap text-foreground">
              {formatCurrency(effectivePrice)}
            </p>
            {hasDiscount && (
              <p className="text-xs text-muted-foreground line-through tabular-nums whitespace-nowrap">
                {formatCurrency(product.price)}
              </p>
            )}
          </div>

          {showQuickAdd && (
            <button
              type="button"
              disabled={outOfStock || addingToBag}
              onClick={handleQuickAdd}
              aria-label={outOfStock ? `${product.title} is out of stock` : `Add ${product.title} to bag`}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] cursor-pointer",
                outOfStock
                  ? "bg-muted text-muted-foreground cursor-not-allowed"
                  : justAdded
                    ? "bg-primary text-primary-foreground border border-primary"
                    : "bg-secondary text-secondary-foreground border border-border hover:bg-primary hover:text-primary-foreground hover:border-primary",
              )}
            >
              {addingToBag ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : justAdded ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Plus className="size-3.5" aria-hidden="true" />
              )}
              <span>{outOfStock ? "Sold out" : justAdded ? "Added" : "Add"}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
