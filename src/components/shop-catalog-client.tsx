"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ProductCard, type ProductCardProps } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { EmptyState, ErrorState, Pagination, Skeleton } from "@/components/ui/states";
import {
  EXPO_EASE,
  MountReveal,
  ScrollStaggerItem,
} from "@/components/motion/primitives";
import { CANONICAL_SKIN_CONCERNS, CANONICAL_SKIN_TYPES } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

const PRICE_RANGES = [
  { label: "Any Price", min: "", max: "" },
  { label: "Under NPR 1,000", min: "0", max: "1000" },
  { label: "NPR 1,000 – 2,500", min: "1000", max: "2500" },
  { label: "NPR 2,500 – 5,000", min: "2500", max: "5000" },
  { label: "Over NPR 5,000", min: "5000", max: "" },
] as const;

const SORT_OPTIONS = [
  { label: "Recommended", value: "featured" },
  { label: "Newest", value: "newest" },
  { label: "Highest Rated", value: "rating" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
] as const;

function CatalogFilterControls({
  compact = false,
  urlSkinType,
  urlConcern,
  selectedPriceIdx,
  urlInStock,
  updateUrlParams,
}: {
  compact?: boolean;
  urlSkinType: string;
  urlConcern: string;
  selectedPriceIdx: number;
  urlInStock: boolean;
  updateUrlParams: (updates: Record<string, string | null>, resetPage?: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "grid gap-3",
        compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
      )}
    >
      <Field label="Skin Type">
        {({ id }) => (
          <Select
            id={id}
            value={urlSkinType}
            onChange={(e) => updateUrlParams({ skinType: e.target.value || null })}
          >
            <option value="">All Skin Types</option>
            {CANONICAL_SKIN_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field label="Skin Concern">
        {({ id }) => (
          <Select
            id={id}
            value={urlConcern}
            onChange={(e) => updateUrlParams({ concern: e.target.value || null })}
          >
            <option value="">All Concerns</option>
            {CANONICAL_SKIN_CONCERNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field label="Price Range">
        {({ id }) => (
          <Select
            id={id}
            value={String(selectedPriceIdx)}
            onChange={(e) => {
              const range = PRICE_RANGES[Number(e.target.value)] ?? PRICE_RANGES[0];
              updateUrlParams({
                minPrice: range.min || null,
                maxPrice: range.max || null,
              });
            }}
          >
            {PRICE_RANGES.map((r, idx) => (
              <option key={r.label} value={idx}>
                {r.label}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <div className="flex items-end">
        <button
          type="button"
          aria-pressed={urlInStock}
          onClick={() => updateUrlParams({ inStock: urlInStock ? null : "true" })}
          className={cn(
            "flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 text-sm font-medium transition-colors cursor-pointer",
            urlInStock
              ? "border-primary bg-status-success-bg text-primary-deep font-semibold"
              : "border-border bg-card text-foreground hover:border-border-strong",
          )}
        >
          <span>In stock only</span>
          <span
            className={cn(
              "size-4 rounded border flex items-center justify-center text-[11px]",
              urlInStock ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-background",
            )}
            aria-hidden="true"
          >
            {urlInStock ? "✓" : ""}
          </span>
        </button>
      </div>
    </div>
  );
}

function ShopCatalogInner({
  categories,
  initialProducts,
  initialTotal,
}: {
  categories: CategoryOption[];
  initialProducts: ProductCardProps["product"][];
  initialTotal: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlSearch = searchParams.get("search") ?? "";
  const urlCategory = searchParams.get("category") ?? "";
  const urlSkinType = searchParams.get("skinType") ?? "";
  const urlConcern = searchParams.get("concern") ?? "";
  const urlMinPrice = searchParams.get("minPrice") ?? "";
  const urlMaxPrice = searchParams.get("maxPrice") ?? "";
  const urlInStock = searchParams.get("inStock") === "true";
  const urlSort = searchParams.get("sort") ?? "featured";
  const urlPage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [products, setProducts] = useState<ProductCardProps["product"][]>(initialProducts);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / 24)));
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const isInitialMount = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const prefersReduced = useReducedMotion();

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(updates)) {
        if (!val) next.delete(key);
        else next.set(key, val);
      }
      if (resetPage && !("page" in updates)) {
        next.delete("page");
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Debounce search input into URL
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      updateUrlParams({ search: trimmed || null });
    }, 320);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateUrlParams]);

  const fetchProducts = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setLoadError("");
    try {
      const query = new URLSearchParams();
      if (urlSearch) query.set("search", urlSearch);
      if (urlCategory) query.set("category", urlCategory);
      if (urlSkinType) query.set("skinType", urlSkinType);
      if (urlConcern) query.set("concern", urlConcern);
      if (urlMinPrice) query.set("minPrice", urlMinPrice);
      if (urlMaxPrice) query.set("maxPrice", urlMaxPrice);
      if (urlInStock) query.set("inStock", "true");
      if (urlSort) query.set("sort", urlSort);
      query.set("page", String(urlPage));
      query.set("limit", "24");

      const res = await fetch(`/api/products?${query.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not load formulations.");
      }
      const list = Array.isArray(data?.products) ? data.products : [];
      setProducts(list);
      setTotal(typeof data?.total === "number" ? data.total : list.length);
      setTotalPages(typeof data?.totalPages === "number" ? Math.max(1, data.totalPages) : 1);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setLoadError(err instanceof Error ? err.message : "Could not load formulations.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [
    urlSearch,
    urlCategory,
    urlSkinType,
    urlConcern,
    urlMinPrice,
    urlMaxPrice,
    urlInStock,
    urlSort,
    urlPage,
  ]);

  useEffect(() => {
    const hasActiveParams =
      Boolean(urlSearch) ||
      Boolean(urlCategory) ||
      Boolean(urlSkinType) ||
      Boolean(urlConcern) ||
      Boolean(urlMinPrice) ||
      Boolean(urlMaxPrice) ||
      urlInStock ||
      urlSort !== "featured" ||
      urlPage > 1;

    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (!hasActiveParams) return;
    }
    void fetchProducts();
  }, [
    fetchProducts,
    urlSearch,
    urlCategory,
    urlSkinType,
    urlConcern,
    urlMinPrice,
    urlMaxPrice,
    urlInStock,
    urlSort,
    urlPage,
  ]);

  const selectedPriceIdx = useMemo(() => {
    const found = PRICE_RANGES.findIndex(
      (r) => r.min === urlMinPrice && r.max === urlMaxPrice,
    );
    return found >= 0 ? found : 0;
  }, [urlMinPrice, urlMaxPrice]);

  const activeFilters = useMemo(() => {
    const list: { key: string; label: string; onClear: () => void }[] = [];
    if (urlSearch) {
      list.push({
        key: "search",
        label: `Search: "${urlSearch}"`,
        onClear: () => {
          setSearchInput("");
          updateUrlParams({ search: null });
        },
      });
    }
    if (urlCategory) {
      const catName = categories.find((c) => c.slug === urlCategory)?.name ?? urlCategory;
      list.push({
        key: "category",
        label: catName,
        onClear: () => updateUrlParams({ category: null }),
      });
    }
    if (urlSkinType) {
      const label = CANONICAL_SKIN_TYPES.find((t) => t.id === urlSkinType)?.label ?? urlSkinType;
      list.push({
        key: "skinType",
        label: `${label} Skin`,
        onClear: () => updateUrlParams({ skinType: null }),
      });
    }
    if (urlConcern) {
      const label = CANONICAL_SKIN_CONCERNS.find((c) => c.id === urlConcern)?.label ?? urlConcern;
      list.push({
        key: "concern",
        label,
        onClear: () => updateUrlParams({ concern: null }),
      });
    }
    if (selectedPriceIdx > 0) {
      list.push({
        key: "price",
        label: PRICE_RANGES[selectedPriceIdx].label,
        onClear: () => updateUrlParams({ minPrice: null, maxPrice: null }),
      });
    }
    if (urlInStock) {
      list.push({
        key: "inStock",
        label: "In stock only",
        onClear: () => updateUrlParams({ inStock: null }),
      });
    }
    return list;
  }, [
    urlSearch,
    urlCategory,
    urlSkinType,
    urlConcern,
    selectedPriceIdx,
    urlInStock,
    categories,
    updateUrlParams,
  ]);

  const resetAllFilters = () => {
    setSearchInput("");
    router.replace(pathname, { scroll: false });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="flex-1">
        {/* Editorial Catalog Header */}
        <section className="border-b border-border bg-muted/45 py-8 sm:py-12">
          <MountReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" y={12}>
            <h1 className="font-editorial text-3xl font-semibold text-foreground sm:text-4xl lg:text-5xl">
              Curated Botanical Skincare
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-text-secondary leading-relaxed sm:text-base">
              Search by formulation, active ingredient, skin type, or concern — exclusively from
              admin-verified apothecaries.
            </p>
          </MountReveal>
        </section>

        {/* Search, Sort & Filter Toolbar */}
        <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <MountReveal delay={0.05} y={14}>
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(23,27,24,0.06)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search formulations or ingredients"
                  placeholder="Search title, ingredient (e.g. niacinamide, cica), or store..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="input-field-base w-full pl-10 pr-10 py-2.5 text-sm"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchInput("");
                      updateUrlParams({ search: null });
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 sm:w-48">
                  <Select
                    aria-label="Sort formulations"
                    value={urlSort}
                    onChange={(e) => updateUrlParams({ sort: e.target.value })}
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden"
                >
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                  Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}
                </Button>
              </div>
            </div>

            {/* Desktop Filters */}
            <div className="hidden lg:block">
              <CatalogFilterControls
                urlSkinType={urlSkinType}
                urlConcern={urlConcern}
                selectedPriceIdx={selectedPriceIdx}
                urlInStock={urlInStock}
                updateUrlParams={updateUrlParams}
              />
            </div>

            {/* Category Strip */}
            <div className="flex flex-wrap items-center gap-2 border-t border-border-light pt-3.5">
              <button
                type="button"
                aria-pressed={!urlCategory}
                onClick={() => updateUrlParams({ category: null })}
                className={cn(
                  "relative min-h-9 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  !urlCategory
                    ? "text-primary-foreground"
                    : "border border-border bg-background text-text-secondary hover:border-border-strong hover:text-foreground",
                )}
              >
                {!urlCategory && (
                  <motion.span
                    layoutId={prefersReduced ? undefined : "shop-cat-pill"}
                    transition={{ duration: 0.25, ease: EXPO_EASE }}
                    className="absolute inset-0 rounded-full bg-primary"
                  />
                )}
                <span className="relative z-10">All Categories</span>
              </button>
              {categories.map((cat) => {
                const active = urlCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateUrlParams({ category: active ? null : cat.slug })
                    }
                    className={cn(
                      "relative min-h-9 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      active
                        ? "text-primary-foreground"
                        : "border border-border bg-background text-text-secondary hover:border-border-strong hover:text-foreground",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={prefersReduced ? undefined : "shop-cat-pill"}
                        transition={{ duration: 0.25, ease: EXPO_EASE }}
                        className="absolute inset-0 rounded-full bg-primary"
                      />
                    )}
                    <span className="relative z-10">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
          </MountReveal>

          {/* Active Filters + Result Count */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-text-secondary tabular-nums">
              {loading
                ? "Updating catalog..."
                : `Showing ${products.length} of ${total} ${total === 1 ? "formulation" : "formulations"}`}
            </p>

            {activeFilters.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <AnimatePresence initial={false}>
                  {activeFilters.map((f) => (
                    <motion.button
                      key={f.key}
                      type="button"
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.16, ease: EXPO_EASE }}
                      onClick={f.onClear}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-primary/40 cursor-pointer"
                    >
                      <span>{f.label}</span>
                      <X className="size-3 text-muted-foreground" aria-hidden="true" />
                    </motion.button>
                  ))}
                </AnimatePresence>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  Reset all
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Product Grid */}
        <section className="mx-auto max-w-7xl px-4 py-6 pb-16 sm:px-6 lg:px-8">
          {loading && products.length === 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="rounded-2xl border border-border bg-card p-3 space-y-3">
                  <Skeleton className="aspect-[4/5] w-full rounded-xl" />
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <ErrorState
              title="Couldn't load catalog"
              message={loadError}
              onRetry={() => void fetchProducts()}
            />
          ) : products.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No formulations match your filters"
              description="Try broadening your skin concern, clearing the ingredient search, or viewing all categories."
              action={
                <Button variant="default" onClick={resetAllFilters}>
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <div className="space-y-8">
              <div
                className={cn(
                  "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 transition-opacity duration-200",
                  loading && "opacity-60",
                )}
              >
                {products.map((product, index) => (
                  <ScrollStaggerItem key={product.id} index={index}>
                    <ProductCard product={product} />
                  </ScrollStaggerItem>
                ))}
              </div>

              <Pagination
                page={urlPage}
                totalPages={totalPages}
                totalItems={total}
                onPageChange={(nextPage) => updateUrlParams({ page: String(nextPage) }, false)}
              />
            </div>
          )}
        </section>
      </main>

      <StoreFooter />

      <Dialog
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter Formulations"
        description="Narrow down products by skin type, concern, price, or availability."
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetAllFilters();
                setMobileFiltersOpen(false);
              }}
            >
              Reset All
            </Button>
            <Button variant="default" size="sm" onClick={() => setMobileFiltersOpen(false)}>
              Show Results ({total})
            </Button>
          </>
        }
      >
        <CatalogFilterControls
          compact
          urlSkinType={urlSkinType}
          urlConcern={urlConcern}
          selectedPriceIdx={selectedPriceIdx}
          urlInStock={urlInStock}
          updateUrlParams={updateUrlParams}
        />
      </Dialog>
    </div>
  );
}

export function ShopCatalogClient(props: {
  categories: CategoryOption[];
  initialProducts: ProductCardProps["product"][];
  initialTotal: number;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ShopCatalogInner {...props} />
    </Suspense>
  );
}
