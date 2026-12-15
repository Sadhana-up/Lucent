"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  LayoutDashboard,
  Package,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { authClient } from "@/lib/auth-client";
import { formatCurrency, formatDate } from "@/lib/format";
import type { SellerOrder } from "@/lib/orders";

interface SellerDashboardProduct {
  id: string;
  slug: string;
  title: string;
  price: number;
  status: string;
  images?: { url: string }[];
}

export default function SellerDashboard() {
  const { data: session } = authClient.useSession();
  const [stats, setStats] = useState({
    revenue: 0,
    orders: 0,
    products: 0,
    monthRevenue: 0,
    monthOrders: 0,
  });
  const [recentOrders, setRecentOrders] = useState<SellerOrder[]>([]);
  const [products, setProducts] = useState<SellerDashboardProduct[]>([]);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [hasStore, setHasStore] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const [ordersRes, productsRes, profileRes] = await Promise.all([
        fetch("/api/seller/orders", { cache: "no-store" }),
        fetch("/api/seller/products", { cache: "no-store" }),
        fetch("/api/seller/profile", { cache: "no-store" }),
      ]);
      setLoadError("");

      const failures: string[] = [];
      if (profileRes.ok) {
        const profile = await profileRes.json();
        setStoreName(profile?.storeName ?? null);
        setIsVerified(Boolean(profile?.isVerified));
        setHasStore(Boolean(profile?.id));
      } else {
        failures.push("store profile");
      }

      if (ordersRes.ok) {
        const orders: SellerOrder[] = await ordersRes.json();
        setRecentOrders(orders.slice(0, 5));

        const isBillable = (order: SellerOrder) =>
          order.paymentStatus === "PAID" &&
          order.status !== "CANCELLED" &&
          order.status !== "REFUNDED";
        const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const billable = orders.filter(isBillable);
        const recent = billable.filter(
          (order) => new Date(order.createdAt).getTime() >= monthAgo,
        );

        setStats((previous) => ({
          ...previous,
          revenue: billable.reduce(
            (sum, order) => sum + order.sellerSubtotal,
            0,
          ),
          orders: orders.length,
          monthRevenue: recent.reduce(
            (sum, order) => sum + order.sellerSubtotal,
            0,
          ),
          monthOrders: recent.length,
        }));
      } else if (ordersRes.status === 403) {
        setRecentOrders([]);
      } else {
        failures.push("orders");
      }

      if (productsRes.ok) {
        const prodData = await productsRes.json();
        const prods = Array.isArray(prodData)
          ? prodData
          : prodData?.products || [];
        setProducts(prods.slice(0, 5));
        setStats((previous) => ({
          ...previous,
          products: prodData.total ?? prods.length,
        }));
      } else {
        failures.push("products");
      }

      if (failures.length > 0) {
        setLoadError(
          `Could not load: ${failures.join(", ")}. Please try again.`,
        );
      }
    } catch {
      setLoadError("Could not load your seller dashboard. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Couldn't load the seller dashboard"
        message={loadError}
        onRetry={() => {
          setLoading(true);
          setLoadError("");
          void loadDashboard();
        }}
      />
    );
  }

  if (hasStore === false) {
    return (
      <EmptyState
        icon={LayoutDashboard}
        title="Set up your apothecary storefront"
        description="Complete your store name, botanical bio, and contact information to apply for verification and begin listing products."
        action={
          <Button href="/seller/profile">
            Set Up Store
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Seller Dashboard
            </h1>
            <StatusBadge
              domain="verification"
              status={isVerified ? "VERIFIED" : "PENDING"}
            />
          </div>
          <p className="mt-1 text-sm text-text-secondary">
            Welcome back,{" "}
            <strong className="font-semibold text-foreground">
              {storeName || session?.user?.name || "Apothecary"}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" href="/seller/orders">
            Manage Orders
          </Button>
          <Button size="sm" href="/seller/products/new">
            <PlusCircle className="size-4" aria-hidden="true" />
            Add Product
          </Button>
        </div>
      </div>

      {!isVerified && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-status-warning-fg/25 bg-status-warning-bg px-5 py-4 text-sm text-status-warning-fg sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Store verification pending</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                You can draft products and refine your storefront now. Your
                products become publicly visible and purchasable once an admin
                verifies your apothecary.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            href="/seller/profile"
            className="shrink-0 border-status-warning-fg/30 bg-card text-status-warning-fg"
          >
            Review Store Profile
          </Button>
        </div>
      )}

      {/* Truthful Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm">
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-secondary">
                Paid Revenue
              </span>
              <DollarSign className="size-4 text-primary" aria-hidden="true" />
            </div>
            <p className="text-2xl font-bold text-foreground tabular-nums">
              {formatCurrency(stats.revenue)}
            </p>
            <p className="text-xs text-text-muted tabular-nums">
              {stats.monthRevenue > 0
                ? `${formatCurrency(stats.monthRevenue)} in last 30 days`
                : "No paid orders in last 30 days"}
            </p>
          </CardContent>
        </Card>

        <Link href="/seller/orders" className="block group">
          <Card interactive size="sm" className="h-full">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-secondary">
                  Total Orders
                </span>
                <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-foreground tabular-nums">
                {stats.orders}
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                View fulfillments
                <ArrowRight className="size-3" aria-hidden="true" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/seller/products" className="block group">
          <Card interactive size="sm" className="h-full">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-secondary">
                  Catalog Products
                </span>
                <Package className="size-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-foreground tabular-nums">
                {stats.products}
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                Manage catalog
                <ArrowRight className="size-3" aria-hidden="true" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/seller/profile" className="block group">
          <Card interactive size="sm" className="h-full">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-secondary">
                  Verification Status
                </span>
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              </div>
              <div className="pt-0.5">
                <StatusBadge
                  domain="verification"
                  status={isVerified ? "VERIFIED" : "PENDING"}
                />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline">
                Store settings
                <ArrowRight className="size-3" aria-hidden="true" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Orders & Catalog */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Recent Orders</CardTitle>
              <Button variant="link" href="/seller/orders" className="text-xs">
                View all
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-text-secondary">
                {isVerified
                  ? "No customer orders yet."
                  : "Orders will appear here after your store is verified."}
              </p>
            ) : (
              <div className="divide-y divide-border-light">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href="/seller/orders"
                    className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                        {order.orderNumber || order.id.slice(0, 8)}
                      </p>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold text-foreground tabular-nums whitespace-nowrap">
                        {formatCurrency(order.sellerSubtotal)}
                      </span>
                      <StatusBadge domain="order" status={order.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Product Catalog</CardTitle>
              <div className="flex items-center gap-3">
                <Button
                  variant="link"
                  href="/seller/products"
                  className="text-xs"
                >
                  View all
                </Button>
                <Button
                  variant="link"
                  href="/seller/products/new"
                  className="text-xs"
                >
                  + Add new
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {products.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-text-secondary">
                  No formulations listed yet.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  href="/seller/products/new"
                >
                  Add your first product
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border-light">
                {products.map((product) => (
                  <Link
                    key={product.id}
                    href={`/seller/products/${product.slug || product.id}/edit`}
                    className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        {product.images?.[0]?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.images[0].url}
                            alt={product.title}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-text-muted">
                            <Package className="size-4" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {product.title}
                        </p>
                        <p className="text-xs text-text-muted tabular-nums">
                          {formatCurrency(product.price ?? 0)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge domain="product" status={product.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
