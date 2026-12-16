"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  FlaskConical,
  Microscope,
  Package,
  Search,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState } from "@/components/ui/states";
import {
  EXPO_EASE,
  MountReveal,
  ScrollReveal,
  ScrollStaggerItem,
} from "@/components/motion/primitives";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface DirectoryProductPreview {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  images: { url: string }[];
  category: { id: string; name: string; slug: string } | null;
}

export interface DirectoryShop {
  id: string;
  storeName: string;
  storeSlug: string;
  bio: string | null;
  logo: string | null;
  banner: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  avgRating: number | null;
  totalReviews: number;
  _count: { products: number };
  categories: { id: string; name: string; slug: string }[];
  products: DirectoryProductPreview[];
}

export interface DirectoryCategory {
  id: string;
  name: string;
  slug: string;
}

export function ShopsDirectoryClient({
  initialShops,
  categories,
}: {
  initialShops: DirectoryShop[];
  categories: DirectoryCategory[];
}) {
  const [shops, setShops] = useState<DirectoryShop[]>(initialShops);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortOption, setSortOption] = useState<"featured" | "products" | "name" | "newest">(
    "featured",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const didMountRef = useRef(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 260);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchShops = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (selectedCategory) params.set("category", selectedCategory);
      params.set("sort", sortOption === "products" ? "featured" : sortOption);

      const res = await fetch(`/api/shops?${params.toString()}`, { signal });
      if (!res.ok) throw new Error("Failed to load apothecaries.");
      const data = await res.json();
      setShops(
        Array.isArray(data)
          ? data
          : Array.isArray(data?.shops)
            ? data.shops
            : [],
      );
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setError("Could not refresh verified apothecaries right now.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const controller = new AbortController();
    fetchShops(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, selectedCategory, sortOption]);

  const displayedShops = useMemo(() => {
    if (sortOption !== "products") return shops;
    return [...shops].sort(
      (a, b) => (b._count?.products ?? 0) - (a._count?.products ?? 0),
    );
  }, [shops, sortOption]);

  const hasFilters = Boolean(search || selectedCategory || sortOption !== "featured");

  const clearAllFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setSelectedCategory("");
    setSortOption("featured");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="flex-1">
        {/* Editorial Header */}
        <section className="border-b border-border bg-muted/55 py-10 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <MountReveal className="max-w-3xl" y={14}>
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                <span>Verified Formulation Studios</span>
              </div>
              <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-5xl leading-[1.12]">
                Botanical Labs &amp; Artisan Apothecaries
              </h1>
              <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-text-secondary">
                Every apothecary listed here has been reviewed and approved by Lucent administrators before their formulations appear in the public catalog.
              </p>
            </MountReveal>

            <MountReveal delay={0.07} y={14} className="mt-8 grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-3">
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xs font-semibold text-foreground">Admin Verified</h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Only verified studios appear in the public directory.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Package className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xs font-semibold text-foreground">Direct Fulfillment</h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Orders route directly to each seller&apos;s fulfillment queue.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ai-surface text-ai">
                  <Microscope className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xs font-semibold text-foreground">Ingredient Transparency</h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Explore studios by active formulation categories.
                  </p>
                </div>
              </div>
            </MountReveal>
          </div>
        </section>

        {/* Controls Bar */}
        <section className="mx-auto -mt-5 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search verified apothecaries or ingredients"
                  placeholder="Search apothecaries, store bio, or active ingredients…"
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

              <div className="flex items-center gap-2.5">
                <label htmlFor="shops-sort" className="sr-only">
                  Sort apothecaries
                </label>
                <Select
                  id="shops-sort"
                  value={sortOption}
                  onChange={(e) =>
                    setSortOption(
                      e.target.value as "featured" | "products" | "name" | "newest",
                    )
                  }
                  className="min-h-11 w-full md:w-52"
                >
                  <option value="featured">Sort: Featured Labs</option>
                  <option value="products">Sort: Most Formulations</option>
                  <option value="name">Sort: Name (A–Z)</option>
                  <option value="newest">Sort: Newly Verified</option>
                </Select>
              </div>
            </div>

            {categories.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto border-t border-border-light pt-3 pb-0.5">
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
                      layoutId={prefersReduced ? undefined : "shops-cat-pill"}
                      transition={{ duration: 0.25, ease: EXPO_EASE }}
                      className="absolute inset-0 rounded-full bg-primary"
                    />
                  )}
                  <span className="relative z-10">All Formulators</span>
                </button>
                {categories.map((cat) => {
                  const active = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(active ? "" : cat.slug)}
                      className={cn(
                        "relative min-h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "text-primary-foreground"
                          : "border border-border bg-background text-text-secondary hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "shops-cat-pill"}
                          transition={{ duration: 0.25, ease: EXPO_EASE }}
                          className="absolute inset-0 rounded-full bg-primary"
                        />
                      )}
                      <span className="relative z-10">{cat.name}</span>
                    </button>
                  );
                })}
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="ml-auto shrink-0 px-2.5 py-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Results */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ScrollReveal className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
              Verified Apothecaries
            </h2>
            <p className="text-xs text-text-secondary tabular-nums">
              Showing {displayedShops.length}{" "}
              {displayedShops.length === 1 ? "apothecary" : "apothecaries"}
            </p>
          </ScrollReveal>

          {error ? (
            <ErrorState message={error} onRetry={() => fetchShops()} />
          ) : loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-96 rounded-2xl border border-border bg-card p-5 space-y-4"
                >
                  <div className="skeleton h-32 w-full rounded-xl" />
                  <div className="skeleton h-6 w-2/3" />
                  <div className="skeleton h-12 w-full" />
                  <div className="skeleton h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : displayedShops.length === 0 ? (
            <EmptyState
              icon={Store}
              title="No apothecaries match your filters"
              description="Try another search keyword or clear your category filter to view all verified studios."
              action={
                hasFilters ? (
                  <Button variant="default" size="sm" onClick={clearAllFilters}>
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayedShops.map((shop, index) => (
                <ScrollStaggerItem key={shop.id} index={index}>
                <article
                  className="group/shop flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[border-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
                >
                  {/* Studio Cover */}
                  <div className={cn("relative h-36 overflow-hidden border-b border-border-light", shop.banner ? "bg-[#EFE9DF]" : "bg-muted")}>
                    {shop.banner ? (
                      <img
                        src={shop.banner}
                        alt={`${shop.storeName} cover`}
                        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/shop:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-between bg-gradient-to-br from-muted to-background px-6">
                        <span className="font-serif text-3xl font-semibold tracking-tight text-primary/25 select-none">
                          {shop.storeName}
                        </span>
                      </div>
                    )}
                    <div className="absolute right-3 top-3">
                      <StatusBadge
                        domain="verification"
                        status={shop.isVerified ? "VERIFIED" : "PENDING"}
                      />
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="-mt-11 mb-3 flex items-end gap-3.5 relative z-10">
                      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-primary font-serif text-2xl font-bold text-primary-foreground shadow-sm">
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
                      <div className="min-w-0 flex-1 pt-5">
                        <Link
                          href={`/shops/${shop.storeSlug}`}
                          className="block truncate font-serif text-lg font-semibold text-foreground hover:text-primary transition-colors"
                        >
                          {shop.storeName}
                        </Link>
                        <p className="text-xs font-medium text-text-secondary tabular-nums">
                          {shop._count.products}{" "}
                          {shop._count.products === 1 ? "formulation" : "formulations"}
                          {shop.avgRating !== null && shop.totalReviews > 0
                            ? ` · ${shop.avgRating.toFixed(1)} ★ (${shop.totalReviews})`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {shop.bio && (
                      <p className="mb-4 line-clamp-3 text-xs leading-relaxed text-text-secondary">
                        {shop.bio}
                      </p>
                    )}

                    {shop.categories.length > 0 && (
                      <div className="mb-4 flex flex-wrap gap-1.5">
                        {shop.categories.slice(0, 3).map((cat) => (
                          <span
                            key={cat.slug}
                            className="rounded-lg border border-border bg-muted/70 px-2 py-0.5 text-xs font-medium text-text-secondary"
                          >
                            {cat.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {shop.products.length > 0 && (
                      <div className="mt-auto border-t border-border-light pt-3.5">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                          Featured Formulations
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {shop.products.slice(0, 3).map((prod) => (
                            <Link
                              key={prod.id}
                              href={`/shop/${prod.slug}`}
                              className="group/prod flex flex-col rounded-xl border border-border-light bg-background p-1.5 transition-colors hover:border-primary/40"
                            >
                              <div className="mb-1.5 aspect-square w-full overflow-hidden rounded-lg bg-muted">
                                <img
                                  src={prod.images?.[0]?.url || "/placeholder-product.svg"}
                                  alt={prod.title}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <span className="line-clamp-1 text-xs font-medium text-foreground group-hover/prod:text-primary">
                                {prod.title}
                              </span>
                              <span className="text-xs font-semibold text-primary tabular-nums">
                                {formatCurrency(prod.discountPrice ?? prod.price)}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-4 pt-1">
                      <Button
                        href={`/shops/${shop.storeSlug}`}
                        variant="outline"
                        className="w-full justify-between"
                      >
                        <span>Visit Apothecary</span>
                        <ChevronRight className="size-4 transition-transform group-hover/button:translate-x-0.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
                </ScrollStaggerItem>
              ))}
            </div>
          )}
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}
