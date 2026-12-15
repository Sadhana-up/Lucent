"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  DollarSign,
  TrendingUp,
  ArrowRight,
  PlusCircle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { SellerOrder } from "@/lib/orders";

const C = {
  primary: "#2D5A3D",
  primaryLight: "#3D7A52",
  primaryDark: "#1E3D2A",
  primaryGhost: "rgba(45, 90, 61, 0.06)",
  primaryGlow: "rgba(45, 90, 61, 0.12)",
  accent: "#7C6BEA",
  accentGhost: "rgba(124, 107, 234, 0.08)",
  bg: "#FAFBFC",
  bgWarm: "#F5F3F0",
  bgCard: "#FFFFFF",
  text: "#1A1D21",
  textSecondary: "#5A5F6B",
  textMuted: "#9CA3AF",
  border: "#E5E7EB",
  borderLight: "#F0F1F3",
};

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
  const [products, setProducts] = useState<
    { id: string; title: string; price: number; status: string; images?: { url: string }[] }[]
  >([]);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [hasStore, setHasStore] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setLoadError("");
      try {
        const [ordersRes, productsRes, profileRes] = await Promise.all([
          fetch("/api/seller/orders", { cache: "no-store" }),
          fetch("/api/seller/products", { cache: "no-store" }),
          fetch("/api/seller/profile", { cache: "no-store" }),
        ]);

        const failures: string[] = [];
        if (profileRes.ok) {
          const profile = await profileRes.json();
          setStoreName(profile?.storeName ?? null);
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
            revenue: billable.reduce((sum, order) => sum + order.sellerSubtotal, 0),
            orders: orders.length,
            monthRevenue: recent.reduce(
              (sum, order) => sum + order.sellerSubtotal,
              0,
            ),
            monthOrders: recent.length,
          }));
        } else if (ordersRes.status === 403) {
          // Unverified sellers cannot access order PII until an admin approves
          // their store; keep the dashboard usable instead of erroring.
          setRecentOrders([]);
        } else {
          failures.push("orders");
        }

        if (productsRes.ok) {
          const prodData = await productsRes.json();
          const prods = Array.isArray(prodData) ? prodData : prodData?.products || [];
          setProducts(prods.slice(0, 5));
          setStats((previous) => ({ ...previous, products: prodData.total ?? prods.length }));
        } else {
          failures.push("products");
        }

        if (failures.length > 0) {
          setLoadError(`Could not load: ${failures.join(", ")}. Please try again.`);
        }
      } catch (err) {
        console.error("Failed to load dashboard:", err);
        setLoadError("Could not load your seller dashboard. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    void loadDashboard();
  }, [reloadToken]);

  if (loadError && !loading) {
    return (
      <div className="flex-1 p-8">
        <div role="alert" className="max-w-xl mx-auto text-center py-16 space-y-4 rounded-2xl bg-white border" style={{ borderColor: C.borderLight }}>
          <p className="text-base font-semibold" style={{ color: "#b54a4a" }}>Couldn&apos;t load the seller dashboard</p>
          <p className="text-sm" style={{ color: C.textSecondary }}>{loadError}</p>
          <Button onClick={() => setReloadToken((value) => value + 1)} className="rounded-xl text-white" style={{ background: "linear-gradient(135deg, #2D5A3D, #3D7A52)" }}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: C.border, borderTopColor: C.primary }} />
      </div>
    );
  }

  if (hasStore === false && !loading) {
    return (
      <div className="flex-1 p-8">
        <div className="max-w-2xl mx-auto text-center py-20">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6" style={{ background: C.primaryGhost }}>
            <LayoutDashboard size={32} style={{ color: C.primary }} />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight mb-3" style={{ color: C.text }}>
            Welcome to your Seller Hub
          </h2>
          <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: C.textSecondary }}>
            Set up your store profile to start selling skincare products on the Lucent marketplace.
          </p>
          <Link href="/seller/profile">
            <Button className="rounded-xl magnetic-btn" style={{ background: "linear-gradient(135deg, #2D5A3D, #3D7A52)", color: "#fff" }}>
              Set Up Store <ArrowRight size={16} className="ml-2" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const metricCards = [
    {
      label: "Total Revenue",
      value: formatCurrency(stats.revenue),
      icon: DollarSign,
      change: stats.monthRevenue > 0 ? formatCurrency(stats.monthRevenue) : "",
    },
    {
      label: "Total Orders",
      value: stats.orders.toString(),
      icon: ShoppingBag,
      change: stats.monthOrders > 0 ? stats.monthOrders.toString() : "",
    },
    {
      label: "Active Products",
      value: stats.products.toString(),
      icon: Package,
      change: "",
      href: "/seller/products",
    },
    { label: "Store Status", value: "Active", icon: TrendingUp, change: "" },
  ];

  return (
    <div className="flex-1 p-6 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b" style={{ borderColor: C.borderLight }}>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: C.text }}>
              Seller Dashboard
            </h1>
            <p className="text-sm mt-1" style={{ color: C.textSecondary }}>
              Welcome back, <span className="font-semibold">{storeName || session?.user?.name || "Artisan"}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/">
              <Button variant="outline" size="sm" className="rounded-xl text-xs font-semibold">
                ← Marketplace Home
              </Button>
            </Link>
            <Link href="/seller/products/new">
              <Button size="sm" className="rounded-xl text-xs font-semibold text-white" style={{ background: "linear-gradient(135deg, #2D5A3D, #3D7A52)" }}>
                <PlusCircle size={14} className="mr-1.5" /> Add Product
              </Button>
            </Link>
          </div>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {metricCards.map((metric, i) => {
            const Icon = metric.icon;
            const cardContent = (
              <div
                className="rounded-2xl p-5 hover-lift animate-fade-in-up opacity-0 block transition-all h-full"
                style={{
                  background: "rgba(255,255,255,0.72)",
                  backdropFilter: "blur(16px) saturate(180%)",
                  WebkitBackdropFilter: "blur(16px) saturate(180%)",
                  border: `1px solid ${C.borderLight}`,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.04), 0 4px 24px rgba(0,0,0,0.02)",
                  animationDelay: `${i * 0.08}s`,
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
                    {metric.label}
                  </span>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: C.primaryGhost }}>
                    <Icon size={14} style={{ color: C.primary }} />
                  </div>
                </div>
                <p className="text-2xl font-semibold tracking-tight" style={{ color: C.text }}>
                  {metric.value}
                </p>
                {metric.change && (
                  <p className="text-xs mt-1" style={{ color: C.primary }}>
                    {metric.change} this month
                  </p>
                )}
                {metric.href && (
                  <span className="text-[11px] font-medium text-emerald-700 mt-2 block">
                    Manage catalog →
                  </span>
                )}
              </div>
            );

            return metric.href ? (
              <Link key={metric.label} href={metric.href} className="block">
                {cardContent}
              </Link>
            ) : (
              <div key={metric.label}>{cardContent}</div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Recent Orders */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: "rgba(255,255,255,0.72)",
              backdropFilter: "blur(16px) saturate(180%)",
              WebkitBackdropFilter: "blur(16px) saturate(180%)",
              border: `1px solid ${C.borderLight}`,
              boxShadow: "0 1px 3px rgba(0,0,0,0.04), 0 4px 24px rgba(0,0,0,0.02)",
            }}
          >
            <div className="p-5 flex items-center justify-between" style={{ borderBottom: `1px solid ${C.borderLight}` }}>
              <h3 className="text-sm font-semibold" style={{ color: C.text }}>Recent Orders</h3>
              <Link href="/seller/orders" className="text-xs font-semibold transition-colors duration-200 hover:opacity-70" style={{ color: C.primary }}>
                View all
              </Link>
            </div>
            <div className="p-5">
              {recentOrders.length === 0 ? (
                <p className="text-sm text-center py-6" style={{ color: C.textMuted }}>No orders yet</p>
              ) : (
                <div className="space-y-3">
                  {recentOrders.map((order) => (
                    <div key={order.id} className="flex items-center justify-between p-3 rounded-xl transition-colors duration-200 hover:bg-[rgba(45,90,61,0.04)]">
                      <div>
                        <p className="text-sm font-semibold" style={{ color: C.text }}>
                          {order.orderNumber || order.id?.slice(0, 8)}
                        </p>
                        <p className="text-xs" style={{ color: C.textMuted }}>
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold" style={{ color: C.text }}>
                          {formatCurrency(order.sellerSubtotal)}
                        </p>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                          style={{
                            background: order.status === "DELIVERED" ? C.primaryGhost : C.accentGhost,
                            color: order.status === "DELIVERED" ? C.primary : C.accent,
                          }}
                        >
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Products */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: "rgba(255,255,255,0.72)",
              backdropFilter: "blur(16px) saturate(180%)",
              WebkitBackdropFilter: "blur(16px) saturate(180%)",
              border: `1px solid ${C.borderLight}`,
              boxShadow: "0 1px 3px rgba(0,0,0,0.04), 0 4px 24px rgba(0,0,0,0.02)",
            }}
          >
            <div className="p-5 flex items-center justify-between" style={{ borderBottom: `1px solid ${C.borderLight}` }}>
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold" style={{ color: C.text }}>Product Catalog</h3>
                <Link href="/seller/products" className="text-xs font-semibold transition-colors duration-200 hover:opacity-70" style={{ color: C.primary }}>
                  View all
                </Link>
              </div>
              <Link href="/seller/products/new" className="text-xs font-semibold flex items-center gap-1 transition-colors duration-200 hover:opacity-70" style={{ color: C.primary }}>
                <PlusCircle size={12} /> Add new
              </Link>
            </div>
            <div className="p-5">
              {products.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-sm mb-3" style={{ color: C.textMuted }}>No products yet</p>
                  <Link href="/seller/products/new">
                    <Button variant="outline" size="sm" className="rounded-xl" style={{ borderColor: C.border, color: C.textSecondary }}>
                      Add your first product
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {products.map((product) => (
                    <Link
                      key={product.id}
                      href={`/seller/products/${product.id}/edit`}
                      className="flex items-center justify-between p-3 rounded-xl transition-colors duration-200 hover:bg-[rgba(45,90,61,0.04)] block"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg flex-shrink-0 overflow-hidden" style={{ background: C.bgWarm }}>
                          {product.images?.[0] && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={product.images[0].url} alt={product.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate hover:text-emerald-800" style={{ color: C.text }}>{product.title}</p>
                          <p className="text-xs" style={{ color: C.textMuted }}>{formatCurrency(product.price ?? 0)}</p>
                        </div>
                      </div>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-semibold flex-shrink-0"
                        style={{
                          background: product.status === "ACTIVE" ? C.primaryGhost : C.accentGhost,
                          color: product.status === "ACTIVE" ? C.primary : C.accent,
                        }}
                      >
                        {product.status}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
