"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Edit,
  ExternalLink,
  Package,
  PlusCircle,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import {
  Breadcrumb,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/format";
import { formatSkinTypeLabel } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

interface SellerProductRow {
  id: string;
  slug: string;
  title: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  status: string;
  skinType: string | null;
  category?: { name: string } | null;
  images: { url: string }[];
}

const FILTERS = [
  { id: "ALL", label: "All" },
  { id: "ACTIVE", label: "Active" },
  { id: "DRAFT", label: "Draft" },
  { id: "OUT_OF_STOCK", label: "Out of stock" },
] as const;

export default function SellerProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<SellerProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [archiveTarget, setArchiveTarget] = useState<SellerProductRow | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");

  async function fetchProducts() {
    try {
      const res = await fetch("/api/seller/products", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not load your products.");
      }
      setLoadError("");
      setProducts(Array.isArray(data) ? data : data?.products || []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load your products.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchProducts();
  }, []);

  async function confirmArchive() {
    if (!archiveTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/products/${encodeURIComponent(archiveTarget.slug)}`,
        { method: "DELETE" },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not archive product.");
      }
      setProducts((prev) => prev.filter((p) => p.slug !== archiveTarget.slug));
      toast({
        tone: "success",
        title: "Product archived",
        description: archiveTarget.title,
      });
      setArchiveTarget(null);
    } catch (err) {
      toast({
        tone: "error",
        title: "Archive failed",
        description:
          err instanceof Error ? err.message : "Could not archive product.",
      });
    } finally {
      setDeleting(false);
    }
  }

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.title
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const isOutOfStock =
      p.status === "OUT_OF_STOCK" || (Number(p.stock) || 0) <= 0;
    if (statusFilter === "OUT_OF_STOCK") return matchesSearch && isOutOfStock;
    if (statusFilter === "ACTIVE")
      return matchesSearch && p.status === "ACTIVE" && !isOutOfStock;
    if (statusFilter === "DRAFT") return matchesSearch && p.status === "DRAFT";
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Dashboard", href: "/seller/dashboard" },
            { label: "Products" },
          ]}
          className="mb-3"
        />

        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Product Catalog
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Manage formulations, inventory counts, pricing, and listing
              visibility.
            </p>
          </div>
          <Button href="/seller/products/new">
            <PlusCircle className="size-4" aria-hidden="true" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search your products"
            placeholder="Search formulations…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by product status"
          className="flex flex-wrap gap-2"
        >
          {FILTERS.map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(filter.id)}
                className={cn(
                  "min-h-10 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-text-secondary hover:border-border-strong hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading seller catalog">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Couldn't load your products"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setLoadError("");
            void fetchProducts();
          }}
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title={
            products.length === 0
              ? "No products listed yet"
              : "No products match your filter"
          }
          description={
            products.length === 0
              ? "Add your first skincare formulation with clear INCI ingredients and stock."
              : "Try clearing the search query or switching the status filter."
          }
          action={
            products.length === 0 ? (
              <Button href="/seller/products/new">
                <PlusCircle className="size-4" aria-hidden="true" />
                Create Product
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filteredProducts.map((product) => {
              const effectiveStatus =
                Number(product.stock) <= 0 || product.status === "OUT_OF_STOCK"
                  ? "OUT_OF_STOCK"
                  : product.status;
              return (
                <Card key={product.id} size="sm">
                  <CardContent className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                        {product.images?.[0]?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.images[0].url}
                            alt={product.title}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-text-muted">
                            <Package className="size-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="truncate text-sm font-semibold text-foreground">
                            {product.title}
                          </h2>
                          <StatusBadge
                            domain="product"
                            status={effectiveStatus}
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {product.category?.name || "Uncategorized"} ·{" "}
                          {formatSkinTypeLabel(product.skinType) ||
                            "All skin types"}
                        </p>
                        <div className="mt-1.5 flex items-center gap-3 text-xs">
                          <span className="font-bold text-foreground tabular-nums">
                            {formatCurrency(product.price)}
                          </span>
                          <span className="text-text-secondary tabular-nums">
                            {product.stock} in stock
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-border-light pt-2.5">
                      <Button
                        variant="outline"
                        size="sm"
                        href={`/shop/${product.slug}`}
                        target="_blank"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        href={`/seller/products/${product.slug}/edit`}
                      >
                        <Edit className="size-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon-sm"
                        onClick={() => setArchiveTarget(product)}
                        aria-label={`Archive ${product.title}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop / Tablet Table */}
          <Card className="hidden overflow-hidden md:block py-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-xs font-semibold uppercase tracking-wider text-text-muted">
                    <th className="p-4">Product</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Price</th>
                    <th className="p-4">Stock</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light">
                  {filteredProducts.map((product) => {
                    const stockNum = Number(product.stock) || 0;
                    const effectiveStatus =
                      stockNum <= 0 || product.status === "OUT_OF_STOCK"
                        ? "OUT_OF_STOCK"
                        : product.status;
                    return (
                      <tr
                        key={product.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                              {product.images?.[0]?.url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={product.images[0].url}
                                  alt={product.title}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className="flex size-full items-center justify-center text-text-muted">
                                  <Package
                                    className="size-4.5"
                                    aria-hidden="true"
                                  />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/seller/products/${product.slug}/edit`}
                                className="block max-w-xs truncate font-semibold text-foreground hover:text-primary"
                              >
                                {product.title}
                              </Link>
                              <span className="block truncate text-xs text-text-muted">
                                {formatSkinTypeLabel(product.skinType) ||
                                  "All skin types"}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="p-4 text-xs font-medium text-text-secondary">
                          {product.category?.name || "Uncategorized"}
                        </td>

                        <td className="p-4 font-semibold text-foreground tabular-nums whitespace-nowrap">
                          {formatCurrency(
                            product.discountPrice &&
                              product.discountPrice < product.price
                              ? product.discountPrice
                              : product.price,
                          )}
                          {product.discountPrice &&
                            product.discountPrice < product.price && (
                              <span className="ml-1.5 text-xs font-normal text-text-muted line-through">
                                {formatCurrency(product.price)}
                              </span>
                            )}
                        </td>

                        <td className="p-4">
                          {stockNum <= 0 ? (
                            <Badge variant="destructive">0 left</Badge>
                          ) : stockNum <= 5 ? (
                            <Badge variant="warning">Low ({stockNum})</Badge>
                          ) : (
                            <span className="text-xs font-medium text-foreground tabular-nums">
                              {stockNum} units
                            </span>
                          )}
                        </td>

                        <td className="p-4">
                          <StatusBadge
                            domain="product"
                            status={effectiveStatus}
                          />
                        </td>

                        <td className="p-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              href={`/shop/${product.slug}`}
                              target="_blank"
                              aria-label={`Preview ${product.title}`}
                            >
                              <ExternalLink
                                className="size-4"
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              href={`/seller/products/${product.slug}/edit`}
                              aria-label={`Edit ${product.title}`}
                            >
                              <Edit className="size-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setArchiveTarget(product)}
                              aria-label={`Archive ${product.title}`}
                              className="text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => {
          if (!deleting) setArchiveTarget(null);
        }}
        onConfirm={confirmArchive}
        title="Archive this formulation?"
        description={
          archiveTarget
            ? `Archive "${archiveTarget.title}"? Archived formulations are hidden from the public shop while existing order history stays intact.`
            : ""
        }
        confirmLabel="Archive Product"
        tone="destructive"
        busy={deleting}
      />
    </div>
  );
}
