"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/format";

interface CartItemData {
  id: string;
  productId: string;
  quantity: number;
  effectivePrice: number;
  inStock: boolean;
  unavailableReason: string | null;
  product: {
    id: string;
    title: string;
    slug: string;
    price: number;
    discountPrice: number | null;
    stock: number;
    images: { url: string }[];
    seller?: {
      storeName: string;
      storeSlug: string;
      isVerified: boolean;
    } | null;
  };
}

export default function CartPage() {
  const { toast } = useToast();
  const [cartItems, setCartItems] = useState<CartItemData[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart");
      if (res.status === 401) {
        setError(null);
        setUnauthorized(true);
        setCartItems([]);
        setTotal(0);
        return;
      }
      if (!res.ok) {
        throw new Error("Could not load your shopping bag.");
      }
      const data = await res.json();
      setError(null);
      setUnauthorized(false);
      setCartItems(data.items ?? []);
      setTotal(Number(data.total ?? 0));
    } catch {
      setError("Unable to load your shopping bag right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCart();
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, [fetchCart]);

  const applyCartSnapshot = (data: { items?: CartItemData[]; total?: number }) => {
    setCartItems(data.items ?? []);
    setTotal(Number(data.total ?? 0));
    window.dispatchEvent(new Event("cart-updated"));
  };

  const updateQuantity = async (itemId: string, nextQty: number) => {
    if (updatingId) return;
    if (nextQty <= 0) {
      await removeItem(itemId);
      return;
    }
    setUpdatingId(itemId);
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartItemId: itemId, quantity: nextQty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Quantity not updated",
          description: data.error || "Please try again.",
        });
        return;
      }
      applyCartSnapshot(data);
    } catch {
      toast({
        tone: "error",
        title: "Network error",
        description: "Unable to update quantity.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const restoreRemovedItem = async (productId: string, quantity: number, title: string) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity }),
      });
      if (!res.ok) {
        toast({ tone: "error", title: "Could not restore item" });
        return;
      }
      const data = await res.json();
      applyCartSnapshot(data);
      toast({ tone: "success", title: "Restored to bag", description: title });
    } catch {
      toast({ tone: "error", title: "Could not restore item" });
    }
  };

  const removeItem = async (itemId: string) => {
    if (updatingId) return;
    const removed = cartItems.find((i) => i.id === itemId);
    setUpdatingId(itemId);

    try {
      const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Could not remove item",
          description: data.error || "Please try again.",
        });
        return;
      }
      applyCartSnapshot(data);
      if (removed) {
        toast({
          tone: "info",
          title: `Removed ${removed.product.title}`,
          action: {
            label: "Undo",
            onClick: () =>
              restoreRemovedItem(
                removed.productId,
                removed.quantity,
                removed.product.title,
              ),
          },
        });
      }
    } catch {
      toast({ tone: "error", title: "Unable to remove item" });
    } finally {
      setUpdatingId(null);
    }
  };

  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const blockedItems = cartItems.filter(
    (item) => !item.inStock || Boolean(item.unavailableReason),
  );
  const canCheckout = cartItems.length > 0 && blockedItems.length === 0;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-20 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[{ label: "Shop", href: "/shop" }, { label: "Shopping Bag" }]}
          className="mb-4"
        />

        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Shopping Bag
            </h1>
            {!loading && !unauthorized && cartItems.length > 0 && (
              <p className="mt-1 text-sm text-text-secondary tabular-nums">
                {totalUnits} {totalUnits === 1 ? "item" : "items"} ready for review
              </p>
            )}
          </div>
          {!loading && !unauthorized && cartItems.length > 0 && (
            <Button href="/shop" variant="ghost" size="sm">
              Continue Shopping
            </Button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="rounded-2xl border border-border bg-card p-4 flex gap-4">
                  <Skeleton className="size-24 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-1/2" />
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-10 w-36 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-4">
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          </div>
        ) : unauthorized ? (
          <EmptyState
            icon={ShoppingBag}
            title="Sign in to view your shopping bag"
            description="Your saved formulations and checkout preferences sync securely to your Lucent account."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button href="/sign-in?callbackUrl=%2Fshop%2Fcart" variant="default">
                  Sign In
                </Button>
                <Button href="/shop" variant="outline">
                  Explore Formulations
                </Button>
              </div>
            }
          />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => {
              setLoading(true);
              setError(null);
              void fetchCart();
            }}
          />
        ) : cartItems.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your shopping bag is empty"
            description="Explore verified botanical skincare formulations or ask Lucent AI for a personalized regimen."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button href="/shop" variant="default">
                  Browse Catalog
                </Button>
                <Button href="/chat" variant="outline">
                  <ConsultIcon className="size-4 text-ai" aria-hidden="true" />
                  Start AI Consult
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Items Column */}
            <div className="lg:col-span-8 space-y-4">
              {blockedItems.length > 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-status-warning-fg/25 bg-status-warning-bg px-4 py-3.5 text-sm text-status-warning-fg"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Action required before checkout</p>
                    <p className="mt-0.5 text-xs">
                      Adjust quantities or remove unavailable items marked below so all items can be fulfilled.
                    </p>
                  </div>
                </div>
              )}

              {cartItems.map((item) => {
                const maxQty = Math.min(20, Math.max(1, item.product.stock));
                const isUpdating = updatingId === item.id;
                const imgUrl =
                  !imgErrors[item.id] && item.product.images?.[0]?.url
                    ? item.product.images[0].url
                    : "/placeholder-product.svg";
                const hasIssue = !item.inStock || Boolean(item.unavailableReason);

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-border bg-card p-4 sm:p-5 transition-colors"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <Link
                        href={`/shop/${item.product.slug}`}
                        className="size-24 sm:size-28 shrink-0 overflow-hidden rounded-xl border border-border-light bg-muted block"
                      >
                        <img
                          src={imgUrl}
                          alt={item.product.title}
                          className="h-full w-full object-cover"
                          onError={() =>
                            setImgErrors((prev) => ({ ...prev, [item.id]: true }))
                          }
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/shop/${item.product.slug}`}
                              className="font-serif text-lg font-semibold text-foreground hover:text-primary transition-colors line-clamp-2"
                            >
                              {item.product.title}
                            </Link>
                            {item.product.seller?.storeName && (
                              <p className="mt-0.5 text-xs text-text-muted">
                                by{" "}
                                {item.product.seller.isVerified ? (
                                  <Link
                                    href={`/shops/${item.product.seller.storeSlug}`}
                                    className="font-medium text-text-secondary hover:text-primary"
                                  >
                                    {item.product.seller.storeName}
                                  </Link>
                                ) : (
                                  <span>{item.product.seller.storeName}</span>
                                )}
                              </p>
                            )}
                          </div>

                          <p className="text-base font-bold text-foreground tabular-nums shrink-0">
                            {formatCurrency(item.effectivePrice * item.quantity)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-primary tabular-nums">
                            {formatCurrency(item.effectivePrice)} each
                          </span>
                          {item.product.discountPrice !== null &&
                            item.product.discountPrice < item.product.price && (
                              <span className="text-text-muted line-through tabular-nums">
                                {formatCurrency(item.product.price)}
                              </span>
                            )}
                          {item.product.stock > 0 && item.product.stock <= 5 && !hasIssue && (
                            <Badge variant="warning">Only {item.product.stock} left</Badge>
                          )}
                        </div>

                        {hasIssue && (
                          <p
                            role="status"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-status-danger-bg px-2.5 py-1 text-xs font-medium text-status-danger-fg"
                          >
                            <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {item.unavailableReason ||
                                (item.product.stock <= 0
                                  ? "Currently out of stock."
                                  : `Only ${item.product.stock} available.`)}
                            </span>
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <div
                            className="inline-flex items-center rounded-xl border border-border bg-background p-0.5"
                            role="group"
                            aria-label={`Quantity for ${item.product.title}`}
                          >
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.product.title}`}
                              disabled={isUpdating}
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="inline-flex size-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="size-4" aria-hidden="true" />
                            </button>
                            <span className="min-w-9 text-center text-sm font-semibold text-foreground tabular-nums">
                              {isUpdating ? (
                                <Loader2 className="mx-auto size-4 animate-spin text-primary" />
                              ) : (
                                item.quantity
                              )}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.product.title}`}
                              disabled={
                                isUpdating ||
                                item.product.stock <= 0 ||
                                item.quantity >= maxQty
                              }
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="inline-flex size-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            aria-label={`Remove ${item.product.title} from bag`}
                            disabled={isUpdating}
                            onClick={() => removeItem(item.id)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-text-secondary transition-colors hover:bg-status-danger-bg hover:text-status-danger-fg disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Summary Column */}
            <aside className="lg:col-span-4">
              <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-5">
                <h2 className="border-b border-border-light pb-3 font-serif text-xl font-semibold text-foreground">
                  Order Summary
                </h2>

                <div className="space-y-2.5 text-sm text-text-secondary">
                  <div className="flex items-center justify-between">
                    <span>
                      Subtotal ({totalUnits} {totalUnits === 1 ? "item" : "items"})
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatCurrency(total)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Standard Shipping</span>
                    <span className="font-semibold text-primary">Included (NPR 0)</span>
                  </div>
                  <p className="text-xs text-text-muted leading-relaxed">
                    Shipping is included on all Cash on Delivery launch orders across Nepal.
                  </p>
                </div>

                <div className="flex items-baseline justify-between border-t border-border-light pt-4">
                  <span className="text-base font-semibold text-foreground">Total</span>
                  <span className="text-2xl font-bold text-foreground tabular-nums">
                    {formatCurrency(total)}
                  </span>
                </div>

                <Button
                  href="/shop/checkout"
                  variant="default"
                  size="lg"
                  disabled={!canCheckout}
                  className="w-full"
                >
                  Proceed to Checkout
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>

                {!canCheckout && blockedItems.length > 0 && (
                  <p className="text-center text-xs text-status-danger-fg">
                    Resolve stock availability notices above to continue.
                  </p>
                )}

                <div className="flex items-center gap-2 rounded-xl bg-muted/65 px-3.5 py-2.5 text-xs text-text-secondary">
                  <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>Verified apothecaries · Pay cash upon delivery</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
