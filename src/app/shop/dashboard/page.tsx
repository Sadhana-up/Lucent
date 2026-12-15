"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Heart,
  Layers,
  MapPin,
  Package,
  ShoppingBag,
  Sliders,
  UserCheck,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ProductCard, type ProductCardProps } from "@/components/product-card";
import {
  MountReveal,
  ScrollReveal,
  ScrollStaggerItem,
} from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Breadcrumb,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/states";
import { authClient } from "@/lib/auth-client";
import { formatCurrency, formatDate, formatItemCount } from "@/lib/format";
import {
  formatSkinConcernLabel,
  formatSkinTypeLabel,
  parseSkinConcerns,
} from "@/lib/taxonomy";

interface DashboardProfile {
  skinType?: string | null;
  skinConcerns?: string | null;
  onboardingCompleted?: boolean;
}

interface DashboardOrderItem {
  id: string;
  quantity: number;
  price?: number;
  priceSnapshot?: number;
  titleSnapshot?: string;
  product?: { title?: string } | null;
}

interface DashboardOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  items?: DashboardOrderItem[];
}

export default function BuyerDashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const [profile, setProfile] = useState<DashboardProfile | null>(null);
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [totalOrdersCount, setTotalOrdersCount] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [addressCount, setAddressCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [recommendedProducts, setRecommendedProducts] = useState<
    ProductCardProps["product"][]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [ordersLoadFailed, setOrdersLoadFailed] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [profRes, ordRes, cartRes, addrRes, wishRes, prodRes] =
        await Promise.all([
          fetch("/api/profile", { cache: "no-store" }),
          fetch("/api/orders?page=1&limit=4", { cache: "no-store" }),
          fetch("/api/cart", { cache: "no-store" }),
          fetch("/api/addresses", { cache: "no-store" }),
          fetch("/api/wishlist?page=1&limit=1", { cache: "no-store" }),
          fetch("/api/products?limit=12&sort=rating", { cache: "no-store" }),
        ]);

      const failures: string[] = [];
      setOrdersLoadFailed(!ordRes.ok);

      let profileForScoring: DashboardProfile | null = null;
      if (profRes.ok) {
        const profData = await profRes.json();
        profileForScoring = profData;
        setProfile(profData);
      } else {
        failures.push("profile");
      }

      if (ordRes.ok) {
        const ordData = await ordRes.json();
        const rows = Array.isArray(ordData) ? ordData : ordData?.orders ?? [];
        setOrders(rows);
        setTotalOrdersCount(
          typeof ordData?.total === "number" ? ordData.total : rows.length,
        );
      } else {
        failures.push("orders");
      }

      if (cartRes.ok) {
        const cartData = await cartRes.json();
        const count =
          cartData?.items?.reduce(
            (sum: number, item: { quantity?: number }) =>
              sum + (item.quantity || 1),
            0,
          ) || 0;
        setCartCount(count);
      } else {
        failures.push("bag");
      }

      if (addrRes.ok) {
        const addrData = await addrRes.json();
        setAddressCount(Array.isArray(addrData) ? addrData.length : 0);
      }

      if (wishRes.ok) {
        const wishData = await wishRes.json();
        setWishlistCount(
          typeof wishData?.total === "number"
            ? wishData.total
            : Array.isArray(wishData?.items)
              ? wishData.items.length
              : 0,
        );
      }

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        const list: ProductCardProps["product"][] = Array.isArray(prodData)
          ? prodData
          : prodData?.products ?? [];
        const skin = String(profileForScoring?.skinType ?? "").toLowerCase();
        const concerns = parseSkinConcerns(profileForScoring?.skinConcerns);

        const score = (product: ProductCardProps["product"]) => {
          const pSkin = String(product.skinType ?? "").toLowerCase();
          const pConcerns = parseSkinConcerns(product.skinConcerns);
          return (
            (skin && (pSkin.includes(skin) || pSkin === "all") ? 2 : 0) +
            concerns.filter((c) => pConcerns.includes(c)).length
          );
        };
        setRecommendedProducts(
          [...list].sort((a, b) => score(b) - score(a)).slice(0, 4),
        );
      } else {
        failures.push("recommendations");
      }

      if (failures.length > 0) {
        setLoadError(
          `Some sections could not refresh (${failures.join(", ")}).`,
        );
      }
    } catch {
      setLoadError("Could not load your dashboard. Please try again.");
      setOrdersLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace("/sign-in?callbackUrl=/shop/dashboard");
      return;
    }
    const role = (session.user as { role?: string }).role?.toLowerCase();
    if (role === "seller") {
      router.replace("/seller/dashboard");
      return;
    }
    if (role === "admin") {
      router.replace("/admin");
      return;
    }
    Promise.resolve().then(() => void loadDashboardData());
  }, [session, isPending, router, loadDashboardData]);

  if (isPending || loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        <StoreNavbar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-8">
          <Skeleton className="h-44 w-full rounded-3xl" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </main>
      </div>
    );
  }

  const user = session?.user;
  const skinLabel = formatSkinTypeLabel(profile?.skinType);
  const concernIds = parseSkinConcerns(profile?.skinConcerns);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-20 sm:px-6 lg:px-8 space-y-10"
      >
        <div>
          <Breadcrumb
            items={[{ label: "Shop", href: "/shop" }, { label: "Dashboard" }]}
            className="mb-3"
          />

          {loadError && (
            <div className="mb-4">
              <ErrorState
                title="Partial refresh warning"
                message={loadError}
                onRetry={() => void loadDashboardData()}
              />
            </div>
          )}

          {/* Editorial Account Welcome */}
          <MountReveal y={14}>
          <section className="rounded-3xl bg-hero px-6 py-8 text-hero-foreground sm:px-10 sm:py-10 shadow-[var(--shadow-card-hover)]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-3">
                <h1 className="font-editorial text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Welcome back, {user?.name?.split(" ")[0] || "Member"}
                </h1>
                <p className="max-w-xl text-sm text-white/85 leading-relaxed">
                  Track your orders, maintain your daily barrier routine, and
                  discover formulations matched to your skin profile.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {skinLabel ? (
                    <Link
                      href="/shop/account"
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
                    >
                      <UserCheck className="size-3.5" aria-hidden="true" />
                      {skinLabel} Skin
                    </Link>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[#1B3B27] hover:bg-[#F2ECE2] transition-colors"
                    >
                      Complete skin profile
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}

                  {concernIds.map((concern) => (
                    <span
                      key={concern}
                      className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white/95"
                    >
                      {formatSkinConcernLabel(concern, true)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 shrink-0">
                <Button
                  href="/chat"
                  variant="secondary"
                  className="bg-white text-[#1B3B27] hover:bg-[#F2ECE2] border-transparent"
                >
                  <ConsultIcon className="size-4 text-[#5C4BC2]" />
                  Consult AI Advisor
                </Button>
                <Button
                  href="/shop"
                  variant="outline"
                  className="border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  Browse Shop
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </section>
          </MountReveal>
        </div>

        {/* Truthful Live Account Metrics */}
        <section aria-label="Account summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MountReveal delay={0.05} y={12}>
          <Link href="/shop/orders" className="block group h-full">
            <Card interactive size="sm" className="h-full">
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-secondary">
                    Orders Placed
                  </span>
                  <Package className="size-4 text-primary" aria-hidden="true" />
                </div>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {totalOrdersCount}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                  View order history
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </MountReveal>

          <MountReveal delay={0.09} y={12}>
          <Link href="/shop/cart" className="block group h-full">
            <Card interactive size="sm" className="h-full">
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-secondary">
                    Shopping Bag
                  </span>
                  <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
                </div>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {cartCount}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                  Review bag
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </MountReveal>

          <MountReveal delay={0.13} y={12}>
          <Link href="/shop/wishlist" className="block group h-full">
            <Card interactive size="sm" className="h-full">
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-secondary">
                    Saved Wishlist
                  </span>
                  <Heart className="size-4 text-primary" aria-hidden="true" />
                </div>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {wishlistCount}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                  Open shortlist
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </MountReveal>

          <MountReveal delay={0.17} y={12}>
          <Link href="/shop/account" className="block group h-full">
            <Card interactive size="sm" className="h-full">
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-secondary">
                    Saved Addresses
                  </span>
                  <MapPin className="size-4 text-primary" aria-hidden="true" />
                </div>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {addressCount}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                  Manage delivery
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </MountReveal>
        </section>

        {/* Recent Orders */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Recent Orders
            </h2>
            <Button variant="link" href="/shop/orders" className="text-xs">
              View all orders ({totalOrdersCount})
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>

          {ordersLoadFailed ? (
            <ErrorState
              title="Couldn't load your orders"
              message="Please retry to inspect your recent orders and delivery tracking."
              onRetry={() => void loadDashboardData()}
            />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No orders yet"
              description="Explore verified cleansers, serums, and sunscreens tailored to your skin type."
              action={<Button href="/shop">Start Shopping</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {orders.slice(0, 2).map((order, index) => {
                const items = order.items ?? [];
                return (
                  <ScrollStaggerItem key={order.id} index={index}>
                  <Card className="h-full">
                    <CardContent className="space-y-4">
                      <div className="flex items-start justify-between gap-3 border-b border-border-light pb-3">
                        <div>
                          <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                            {order.orderNumber}
                          </p>
                          <p className="mt-0.5 text-xs text-text-secondary">
                            {formatDate(order.createdAt)} ·{" "}
                            {formatItemCount(
                              items.reduce((s, i) => s + i.quantity, 0),
                            )}
                          </p>
                        </div>
                        <StatusBadge domain="order" status={order.status} />
                      </div>

                      <div className="space-y-1.5">
                        {items.slice(0, 2).map((item) => {
                          const title =
                            item.titleSnapshot ||
                            item.product?.title ||
                            "Formulation";
                          const unitPrice = item.priceSnapshot ?? item.price ?? 0;
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="truncate font-medium text-foreground">
                                {item.quantity} × {title}
                              </span>
                              <span className="shrink-0 font-semibold text-text-secondary tabular-nums whitespace-nowrap">
                                {formatCurrency(unitPrice * item.quantity)}
                              </span>
                            </div>
                          );
                        })}
                        {items.length > 2 && (
                          <p className="text-xs text-text-muted">
                            +{items.length - 2} more items
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-border-light pt-3">
                        <div>
                          <span className="text-xs text-text-secondary">
                            Total{" "}
                          </span>
                          <span className="text-sm font-bold text-primary tabular-nums whitespace-nowrap">
                            {formatCurrency(order.totalAmount ?? 0)}
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          href={`/shop/orders/${order.id}`}
                        >
                          Order Details
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  </ScrollStaggerItem>
                );
              })}
            </div>
          )}
        </section>

        {/* Recommended Formulations */}
        {recommendedProducts.length > 0 && (
          <section className="space-y-4">
            <ScrollReveal className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  {skinLabel
                    ? `Matched for ${skinLabel} Skin`
                    : "Curated Clean Formulations"}
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Verified botanical formulas ranked for your skin profile and
                  community ratings.
                </p>
              </div>
              <Button variant="link" href="/shop" className="text-xs">
                Explore Full Catalog
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            </ScrollReveal>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommendedProducts.map((product, index) => (
                <ScrollStaggerItem key={product.id} index={index}>
                  <ProductCard product={product} />
                </ScrollStaggerItem>
              ))}
            </div>
          </section>
        )}

        {/* Marketplace Tools */}
        <section
          aria-label="Skincare tools"
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <ScrollStaggerItem index={0}>
          <Link href="/chat" className="block group h-full">
            <Card interactive className="h-full">
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-status-ai-bg text-status-ai-fg">
                      <ConsultIcon className="size-5" />
                    </span>
                    <Badge variant="ai">AI Advisor</Badge>
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    Skin Consult & Photo Check
                  </h3>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Share skin concerns or a clear photo to get ingredient-first
                    guidance and formulation suggestions.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-status-ai-fg group-hover:underline">
                  Open AI Consult
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </ScrollStaggerItem>

          <ScrollStaggerItem index={1}>
          <Link href="/shop/routine" className="block group h-full">
            <Card interactive className="h-full">
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-primary">
                    <Sliders className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-foreground">
                    Daily AM/PM Routine Builder
                  </h3>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Organize morning and evening layers while checking active
                    ingredients for conflicts.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                  Open Routine Builder
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </ScrollStaggerItem>

          <ScrollStaggerItem index={2}>
          <Link href="/shops" className="block group h-full">
            <Card interactive className="h-full">
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-primary">
                    <Layers className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-foreground">
                    Verified Apothecaries
                  </h3>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    Browse admin-verified Nepali skincare brands and independent
                    botanical formulators.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                  Browse Apothecaries
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </Link>
          </ScrollStaggerItem>
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}
