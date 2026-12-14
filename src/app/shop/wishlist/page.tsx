"use client";

import { useCallback, useEffect, useState } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useWishlistIds } from "@/lib/wishlist-client";

type WishlistItem = {
  id: string;
  productId: string;
  product: Parameters<typeof ProductCard>[0]["product"];
};

export default function WishlistPage() {
  const { toast } = useToast();
  const { setProductWishlisted } = useWishlistIds();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const loadWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist?limit=50", { cache: "no-store" });
      if (res.status === 401) {
        setLoadError("");
        setNeedsSignIn(true);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not load your wishlist.");
      }
      setLoadError("");
      setNeedsSignIn(false);
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load your wishlist.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  const handleWishlistChange = (item: WishlistItem, nextWishlisted: boolean) => {
    if (nextWishlisted) return;
    setItems((prev) => prev.filter((row) => row.productId !== item.productId));
    toast({
      tone: "info",
      title: "Removed from wishlist",
      description: item.product.title,
      action: {
        label: "Undo",
        onClick: async () => {
          try {
            const res = await fetch("/api/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: item.productId }),
            });
            if (!res.ok) throw new Error("Failed");
            setProductWishlisted(item.productId, true);
            setItems((prev) =>
              prev.some((row) => row.productId === item.productId)
                ? prev
                : [item, ...prev],
            );
          } catch {
            toast({
              tone: "error",
              title: "Could not restore wishlist item",
            });
          }
        },
      },
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-20 sm:px-6 lg:px-8"
      >
        <Breadcrumb
          items={[{ label: "Shop", href: "/shop" }, { label: "Wishlist" }]}
          className="mb-4"
        />

        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-editorial text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Saved Formulations
            </h1>
            <p className="mt-1.5 text-sm text-text-secondary">
              {loading
                ? "Loading your saved skincare shortlist…"
                : needsSignIn
                  ? "Sign in to keep track of formulations you want to revisit."
                  : `${items.length} ${items.length === 1 ? "formulation" : "formulations"} saved`}
            </p>
          </div>
          {!needsSignIn && items.length > 0 && (
            <Button variant="outline" href="/shop/routine" size="sm">
              Compare in Routine Builder
            </Button>
          )}
        </div>

        {needsSignIn ? (
          <EmptyState
            icon={Heart}
            title="Sign in to view your wishlist"
            description="Save cleansers, serums, and sunscreens across sessions and build your daily AM/PM routine."
            action={
              <Button href="/sign-in?callbackUrl=/shop/wishlist">
                Sign in to Lucent
              </Button>
            }
          />
        ) : loading ? (
          <div
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            aria-label="Loading saved formulations"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-border bg-card p-3 space-y-3"
              >
                <Skeleton className="aspect-[4/5] w-full rounded-xl" />
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <ErrorState
            title="Could not load wishlist"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError("");
              void loadWishlist();
            }}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Your wishlist is empty"
            description="Tap the heart icon on any formulation in the catalog to bookmark it here for later."
            action={
              <Button href="/shop">
                <ShoppingBag className="size-4" aria-hidden="true" />
                Explore Formulations
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <ProductCard
                key={item.id}
                product={item.product}
                onWishlistChange={(_id, next) =>
                  handleWishlistChange(item, next)
                }
              />
            ))}
          </div>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
