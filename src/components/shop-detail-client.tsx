"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Package, Phone, Search, Store, X } from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ProductCard, type ProductCardProps } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Breadcrumb, EmptyState } from "@/components/ui/states";
import {
  EXPO_EASE,
  MountReveal,
  ScrollStaggerItem,
} from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

export interface ShopDetailData {
  id: string;
  storeName: string;
  storeSlug: string;
  bio: string | null;
  logo: string | null;
  banner: string | null;
  phone: string | null;
  isVerified: boolean;
  totalProducts: number;
  avgRating: number | null;
  totalReviews: number;
  products: ProductCardProps["product"][];
}

export function ShopDetailClient({
  shop,
  isPreview,
}: {
  shop: ShopDetailData;
  isPreview: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const prefersReduced = useReducedMotion();

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of shop.products) {
      const cat = p.category as { name?: string; slug?: string } | null | undefined;
      if (cat?.name && cat?.slug) {
        map.set(cat.slug, cat.name);
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [shop.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shop.products.filter((p) => {
      const cat = p.category as { name?: string; slug?: string } | null | undefined;
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false);
      const matchesCategory = !selectedCategory || cat?.slug === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [shop.products, search, selectedCategory]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-16 sm:px-6 sm:py-8 lg:px-8">
        {isPreview && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-warning-fg/25 bg-status-warning-bg px-4 py-3 text-sm text-status-warning-fg"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Studio Preview:</strong> This apothecary profile is hidden from public buyers until verified by an administrator.
              </span>
            </div>
          </div>
        )}

        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Apothecaries", href: "/shops" },
            { label: shop.storeName },
          ]}
          className="mb-6"
        />

        {/* Profile Header Card */}
        <MountReveal y={14}>
        <section className="mb-8 overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className={cn("relative h-44 sm:h-56 border-b border-border-light overflow-hidden", shop.banner ? "bg-[#EFE9DF]" : "bg-muted")}>
            {shop.banner ? (
              <img
                src={shop.banner}
                alt={`${shop.storeName} studio`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted to-background px-6 text-center">
                <span className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-primary/20 select-none">
                  {shop.storeName}
                </span>
              </div>
            )}
          </div>

          <div className="px-5 pb-6 sm:px-8 sm:pb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between -mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
              <div className="flex size-24 sm:size-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-primary font-serif text-3xl font-bold text-primary-foreground shadow-md">
                {shop.logo ? (
                  <img
                    src={shop.logo}
                    alt={shop.storeName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  shop.storeName?.[0]?.toUpperCase() || "L"
                )}
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
                    {shop.storeName}
                  </h1>
                  <StatusBadge
                    domain="verification"
                    status={shop.isVerified ? "VERIFIED" : "PENDING"}
                  />
                </div>

                {shop.bio && (
                  <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
                    {shop.bio}
                  </p>
                )}

                {shop.phone && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted">
                    <Phone className="size-3.5 text-primary" aria-hidden="true" />
                    <span>{shop.phone}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-6 border-t border-border pt-4 md:border-t-0 md:pt-0 shrink-0">
              <div>
                <p className="font-serif text-2xl font-bold text-primary tabular-nums">
                  {shop.totalProducts}
                </p>
                <p className="text-xs text-text-muted">
                  {shop.totalProducts === 1 ? "Formulation" : "Formulations"}
                </p>
              </div>
              <div>
                {shop.avgRating !== null && shop.totalReviews > 0 ? (
                  <>
                    <p className="font-serif text-2xl font-bold text-foreground tabular-nums">
                      {shop.avgRating.toFixed(1)} ★
                    </p>
                    <p className="text-xs text-text-muted tabular-nums">
                      {shop.totalReviews} {shop.totalReviews === 1 ? "review" : "reviews"}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-foreground">No reviews yet</p>
                    <p className="text-xs text-text-muted">Buyer rating</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
        </MountReveal>

        {/* Filter & Search Toolbar */}
        <MountReveal delay={0.06} y={12}>
        <section
          aria-label="Filter apothecary formulations"
          className="mb-8 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={`Search formulations by ${shop.storeName}`}
              placeholder={`Search formulations by ${shop.storeName}…`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field-base min-h-11 w-full pl-10 pr-10 text-sm"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedCategory("")}
                className={cn(
                  "relative min-h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  selectedCategory === ""
                    ? "text-primary-foreground"
                    : "border border-border bg-background text-text-secondary hover:bg-muted hover:text-foreground",
                )}
              >
                {selectedCategory === "" && (
                  <motion.span
                    layoutId={prefersReduced ? undefined : "shop-detail-cat-pill"}
                    transition={{ duration: 0.25, ease: EXPO_EASE }}
                    className="absolute inset-0 rounded-full bg-primary"
                  />
                )}
                <span className="relative z-10">All Formulations</span>
              </button>
              {categories.map((c) => {
                const active = selectedCategory === c.slug;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setSelectedCategory(active ? "" : c.slug)}
                    className={cn(
                      "relative min-h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "text-primary-foreground"
                        : "border border-border bg-background text-text-secondary hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={prefersReduced ? undefined : "shop-detail-cat-pill"}
                        transition={{ duration: 0.25, ease: EXPO_EASE }}
                        className="absolute inset-0 rounded-full bg-primary"
                      />
                    )}
                    <span className="relative z-10">{c.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
        </MountReveal>

        {/* Product Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((prod, index) => (
              <ScrollStaggerItem key={prod.id} index={index}>
                <ProductCard product={prod} />
              </ScrollStaggerItem>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={shop.products.length === 0 ? Store : Package}
            title={
              shop.products.length === 0
                ? "No active formulations listed yet"
                : "No formulations match your search"
            }
            description={
              shop.products.length === 0
                ? `${shop.storeName} has not published any public products yet.`
                : "Try clearing your search or category filter."
            }
            action={
              search || selectedCategory ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("");
                  }}
                >
                  Reset Filters
                </Button>
              ) : (
                <Button href="/shops" variant="outline" size="sm">
                  Explore Other Apothecaries
                </Button>
              )
            }
          />
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
