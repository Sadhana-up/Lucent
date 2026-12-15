"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  Ban,
  CheckCircle2,
  Eye,
  ExternalLink,
  Layers,
  MessageSquareText,
  Package,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  UserCog,
  Users,
} from "lucide-react";
import { AdminOrderModal } from "@/components/admin-order-modal";
import { StarRating } from "@/components/star-rating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
} from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/orders";
import { cn } from "@/lib/utils";

type TabId =
  | "overview"
  | "orders"
  | "sellers"
  | "products"
  | "reviews"
  | "users"
  | "categories"
  | "audit";

const VALID_TABS: readonly TabId[] = [
  "overview",
  "orders",
  "sellers",
  "products",
  "reviews",
  "users",
  "categories",
  "audit",
];

type Stats = {
  users: {
    total: number;
    byRole: Record<string, number>;
    newInPeriod: number;
    unverifiedSellers: number;
  };
  products: {
    total: number;
    active: number;
    lowStock: number;
    categories: number;
  };
  orders: {
    total: number;
    byStatus: Record<string, number>;
    newInPeriod: number;
    revenue: number;
    revenueExcludingCancelled: number;
    pendingRefunds: number;
  };
  reviews: { total: number };
  recentOrders: {
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: number;
    paymentStatus: string;
    createdAt: string;
    customer: { name: string; email: string };
  }[];
  recentUsers: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: string;
  }[];
};

type ConfirmState = {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "default" | "destructive";
  run: () => Promise<void>;
};

export default function AdminDashboard() {
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawTab = searchParams.get("tab") as TabId | null;
  const activeTab: TabId =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : "overview";

  const selectTab = (nextTab: TabId) => {
    const href = nextTab === "overview" ? "/admin" : `/admin?tab=${nextTab}`;
    router.replace(href, { scroll: false });
  };

  // Global overview stats
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  // Users
  const [users, setUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [impersonating, setImpersonating] = useState<string | null>(null);

  // Sellers
  const [sellers, setSellers] = useState<any[]>([]);
  const [sellersLoading, setSellersLoading] = useState(false);
  const [sellersError, setSellersError] = useState("");
  const [sellerPage, setSellerPage] = useState(1);
  const [sellerTotal, setSellerTotal] = useState(0);
  const [sellerTotalPages, setSellerTotalPages] = useState(1);
  const [sellerFilter, setSellerFilter] = useState<"all" | "false" | "true">("all");

  // Products
  const [products, setProducts] = useState<any[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState("");
  const [productPage, setProductPage] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [productTotalPages, setProductTotalPages] = useState(1);

  // Reviews
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");
  const [reviewQuery, setReviewQuery] = useState("");
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [reviewTotalPages, setReviewTotalPages] = useState(1);

  // Orders
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [inspectingOrder, setInspectingOrder] = useState<any | null>(null);

  // Categories
  const [categories, setCategories] = useState<any[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catSaving, setCatSaving] = useState(false);

  // Audit Log
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(1);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError("");
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load marketplace metrics.");
      }
      setStats(data);
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : "Failed to load metrics.",
      );
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError("");
    try {
      const params = new URLSearchParams({
        page: String(userPage),
        limit: "20",
      });
      if (userQuery.trim()) params.set("search", userQuery.trim());
      const res = await fetch(`/api/admin/users?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load users.");
      setUsers(data?.users ?? []);
      setUserTotal(data?.total ?? 0);
      setUserTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setUsersError(
        err instanceof Error ? err.message : "Failed to load users.",
      );
    } finally {
      setUsersLoading(false);
    }
  }, [userPage, userQuery]);

  const loadSellers = useCallback(async () => {
    setSellersLoading(true);
    setSellersError("");
    try {
      const params = new URLSearchParams({
        page: String(sellerPage),
        limit: "20",
      });
      if (sellerFilter !== "all") params.set("verified", sellerFilter);
      const res = await fetch(`/api/admin/sellers?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load sellers.");
      setSellers(data?.sellers ?? []);
      setSellerTotal(data?.total ?? 0);
      setSellerTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setSellersError(
        err instanceof Error ? err.message : "Failed to load sellers.",
      );
    } finally {
      setSellersLoading(false);
    }
  }, [sellerPage, sellerFilter]);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const params = new URLSearchParams({
        page: String(productPage),
        limit: "20",
      });
      if (productQuery.trim()) params.set("search", productQuery.trim());
      if (productStatusFilter) params.set("status", productStatusFilter);
      const res = await fetch(`/api/admin/products?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load products.");
      setProducts(data?.products ?? []);
      setProductTotal(data?.total ?? 0);
      setProductTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setProductsError(
        err instanceof Error ? err.message : "Failed to load products.",
      );
    } finally {
      setProductsLoading(false);
    }
  }, [productPage, productQuery, productStatusFilter]);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    setReviewsError("");
    try {
      const params = new URLSearchParams({
        page: String(reviewPage),
        limit: "20",
      });
      if (reviewQuery.trim()) params.set("search", reviewQuery.trim());
      const res = await fetch(`/api/admin/reviews?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load reviews.");
      setReviews(data?.reviews ?? []);
      setReviewTotal(data?.total ?? 0);
      setReviewTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setReviewsError(
        err instanceof Error ? err.message : "Failed to load reviews.",
      );
    } finally {
      setReviewsLoading(false);
    }
  }, [reviewPage, reviewQuery]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError("");
    try {
      const params = new URLSearchParams({
        page: String(orderPage),
        limit: "20",
      });
      if (orderStatus) params.set("status", orderStatus);
      if (orderSearch.trim()) params.set("search", orderSearch.trim());
      const res = await fetch(`/api/admin/orders?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load orders.");
      setOrders(data?.orders ?? []);
      setOrderTotal(data?.total ?? 0);
      setOrderTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Failed to load orders.",
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [orderPage, orderStatus, orderSearch]);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(data?.error || "Failed to load categories.");
      setCategories(Array.isArray(data) ? data : data?.categories ?? []);
    } catch (err) {
      setCategoriesError(
        err instanceof Error ? err.message : "Failed to load categories.",
      );
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError("");
    try {
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: "25",
      });
      const res = await fetch(`/api/admin/audit?${params}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Failed to load audit log.");
      setAuditLogs(data?.logs ?? []);
      setAuditTotal(data?.total ?? 0);
      setAuditTotalPages(Math.max(1, data?.totalPages ?? 1));
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : "Failed to load audit log.",
      );
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (activeTab === "users") void loadUsers();
    else if (activeTab === "sellers") void loadSellers();
    else if (activeTab === "products") void loadProducts();
    else if (activeTab === "reviews") void loadReviews();
    else if (activeTab === "orders") void loadOrders();
    else if (activeTab === "categories") void loadCategories();
    else if (activeTab === "audit") void loadAudit();
  }, [
    activeTab,
    loadUsers,
    loadSellers,
    loadProducts,
    loadReviews,
    loadOrders,
    loadCategories,
    loadAudit,
  ]);

  const runConfirm = async () => {
    if (!confirmState || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmState.run();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleVerifySeller = async (sellerId: string, nextVerified: boolean) => {
    const res = await fetch("/api/admin/sellers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sellerId, isVerified: nextVerified }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Verification update failed",
        description: data.error || "Please try again.",
      });
      return;
    }
    setSellers((prev) =>
      prev.map((s) =>
        s.id === sellerId ? { ...s, isVerified: nextVerified } : s,
      ),
    );
    toast({
      tone: "success",
      title: nextVerified ? "Apothecary verified" : "Verification revoked",
    });
    void loadStats();
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role: newRole }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Role update failed",
        description: data.error || "Please try again.",
      });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
    );
    toast({ tone: "success", title: `Role updated to ${newRole}` });
  };

  const handleToggleBan = async (userId: string, currentlyBanned: boolean) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        action: currentlyBanned ? "unban" : "ban",
        banReason: !currentlyBanned ? "Suspended by Administrator" : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Account update failed",
        description: data.error || "Please try again.",
      });
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, banned: !currentlyBanned } : u,
      ),
    );
    toast({
      tone: "success",
      title: !currentlyBanned ? "User suspended" : "User ban lifted",
    });
  };

  const handleImpersonate = async (userId: string, userName: string) => {
    setImpersonating(userId);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Impersonation failed",
          description: data.error || "Could not start impersonation.",
        });
        return;
      }
      toast({
        tone: "info",
        title: `Impersonating ${userName}`,
        description: "Redirecting to storefront…",
      });
      window.location.href = "/";
    } catch {
      toast({ tone: "error", title: "Impersonation request failed" });
    } finally {
      setImpersonating(null);
    }
  };

  const handleProductModeration = async (
    productId: string,
    payload: { status?: string; archive?: boolean },
  ) => {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Product update failed",
        description: data.error || "Please try again.",
      });
      return;
    }
    if (payload.archive) {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      toast({ tone: "success", title: "Product archived" });
    } else if (payload.status) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId ? { ...p, status: payload.status } : p,
        ),
      );
      toast({ tone: "success", title: `Product marked ${payload.status}` });
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    const res = await fetch(
      `/api/admin/reviews?id=${encodeURIComponent(reviewId)}`,
      { method: "DELETE" },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({
        tone: "error",
        title: "Could not delete review",
        description: data.error || "Please try again.",
      });
      return;
    }
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    toast({ tone: "success", title: "Review removed" });
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatSaving(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          description: catDesc.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not create category.");
      }
      setCategories((prev) => [...prev, data]);
      setCatName("");
      setCatDesc("");
      toast({ tone: "success", title: `Category "${data.name}" created` });
    } catch (err) {
      toast({
        tone: "error",
        title: "Could not create category",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeactivateCategory = async (catId: string, catLabel: string) => {
    const res = await fetch(`/api/categories?id=${encodeURIComponent(catId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not deactivate category" });
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    toast({ tone: "info", title: `Deactivated "${catLabel}"` });
  };

  const openOrderModal = async (orderId: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const full = await res.json();
      setInspectingOrder(full);
    } catch {
      toast({ tone: "error", title: "Could not load full order details" });
    }
  };

  const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: "overview", label: "Overview", icon: Layers },
    { id: "orders", label: "Orders", icon: ShoppingBag },
    { id: "sellers", label: "Sellers", icon: Store },
    { id: "products", label: "Products", icon: Package },
    { id: "reviews", label: "Reviews", icon: MessageSquareText },
    { id: "users", label: "Users", icon: Users },
    { id: "categories", label: "Categories", icon: Tag },
    { id: "audit", label: "Audit Log", icon: ShieldCheck },
  ];

  const metricCards = stats
    ? [
        {
          label: "Net Revenue",
          value: formatCurrency(stats.orders.revenueExcludingCancelled),
          icon: TrendingUp,
          note: `${stats.orders.total} orders total`,
        },
        {
          label: "Pending Refunds",
          value: String(stats.orders.pendingRefunds ?? 0),
          icon: Receipt,
          note: "Returns / refunds awaiting action",
        },
        {
          label: "Unverified Sellers",
          value: String(stats.users.unverifiedSellers ?? 0),
          icon: Store,
          note: `${stats.users.byRole.seller ?? 0} total seller accounts`,
        },
        {
          label: "Pending Orders",
          value: String(stats.orders.byStatus.PENDING ?? 0),
          icon: ShoppingBag,
          note: `${stats.orders.newInPeriod} new in last 7 days`,
        },
        {
          label: "Active Formulations",
          value: String(stats.products.active),
          icon: Package,
          note: `${stats.products.lowStock} low stock · ${stats.products.total} total`,
        },
        {
          label: "Registered Users",
          value: String(stats.users.total),
          icon: Users,
          note: `+${stats.users.newInPeriod} joined this week`,
        },
        {
          label: "Verified Reviews",
          value: String(stats.reviews.total),
          icon: Award,
          note: `Across ${stats.products.categories} categories`,
        },
        {
          label: "Admins",
          value: String(stats.users.byRole.admin ?? 0),
          icon: UserCog,
          note: "Marketplace operators",
        },
      ]
    : [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Platform Operations
          </h1>
          <p className="mt-1 text-xs text-text-secondary">
            Signed in as{" "}
            <strong className="font-semibold text-foreground">
              {session?.user?.name}
            </strong>{" "}
            · {session?.user?.email}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={statsLoading}
          onClick={() => void loadStats()}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Refresh Metrics
        </Button>
      </div>

      {/* Synchronized Tab Switcher */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(t.id)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-text-secondary hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── OVERVIEW ────────────────────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {statsLoading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-2xl" />
              ))}
            </div>
          ) : statsError || !stats ? (
            <ErrorState
              title="Could not load marketplace metrics"
              message={statsError || "Please check your session and retry."}
              onRetry={() => void loadStats()}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {metricCards.map((m) => {
                  const Icon = m.icon;
                  return (
                    <Card key={m.label} size="sm">
                      <CardContent className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-text-secondary">
                            {m.label}
                          </span>
                          <Icon
                            className="size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xl font-bold text-foreground tabular-nums sm:text-2xl">
                          {m.value}
                        </p>
                        <p className="text-xs text-text-muted">{m.note}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardHeader className="border-b border-border-light pb-3">
                  <CardTitle className="text-sm">Order Status Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="flex flex-wrap gap-2.5">
                    {Object.entries(stats.orders.byStatus).map(
                      ([status, count]) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => {
                            setOrderStatus(status);
                            setOrderPage(1);
                            selectTab("orders");
                          }}
                          className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 hover:border-primary/40 transition-colors cursor-pointer"
                        >
                          <StatusBadge domain="order" status={status} />
                          <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                            {count}
                          </span>
                        </button>
                      ),
                    )}
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader className="border-b border-border-light pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">Recent Orders</CardTitle>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => selectTab("orders")}
                        className="text-xs"
                      >
                        Manage all
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-3 space-y-2">
                    {stats.recentOrders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => void openOrderModal(o.id)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border-light bg-muted/35 p-3 text-left transition-colors hover:border-primary/40 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-bold text-primary tabular-nums">
                            {o.orderNumber}
                          </span>
                          <p className="mt-0.5 truncate text-xs text-text-secondary">
                            {o.customer?.name} · {o.customer?.email}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-xs font-bold text-foreground tabular-nums whitespace-nowrap">
                            {formatCurrency(o.totalAmount)}
                          </span>
                          <StatusBadge domain="order" status={o.status} />
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="border-b border-border-light pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">
                        Recent Registrations
                      </CardTitle>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => selectTab("users")}
                        className="text-xs"
                      >
                        Directory
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-3 space-y-2">
                    {stats.recentUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-light bg-muted/35 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {u.name}
                          </p>
                          <p className="truncate text-xs text-text-secondary">
                            {u.email}
                          </p>
                        </div>
                        <Badge
                          variant={
                            u.role?.toLowerCase() === "admin"
                              ? "warning"
                              : u.role?.toLowerCase() === "seller"
                                ? "default"
                                : "secondary"
                          }
                        >
                          {u.role}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── ORDERS ──────────────────────────────────────────────────────────── */}
      {activeTab === "orders" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Order Management</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {orderTotal} total orders · inspect fulfillments, returns, and
                  refunds.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Search orders by order number or customer"
                    placeholder="Order # or customer…"
                    value={orderSearch}
                    onChange={(e) => {
                      setOrderSearch(e.target.value);
                      setOrderPage(1);
                    }}
                    className="pl-9 sm:w-56"
                  />
                </div>
                <Select
                  aria-label="Filter orders by status"
                  value={orderStatus}
                  onChange={(e) => {
                    setOrderStatus(e.target.value);
                    setOrderPage(1);
                  }}
                  className="sm:w-44"
                >
                  <option value="">All statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ORDER_STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {ordersLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : ordersError ? (
              <ErrorState
                title="Could not load orders"
                message={ordersError}
                onRetry={() => void loadOrders()}
              />
            ) : orders.length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="No orders match your filter"
                description="Try clearing your search or status filter."
              />
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-primary">
                            {o.orderNumber}
                          </p>
                          <p className="text-xs font-medium text-foreground">
                            {o.customer?.name}
                          </p>
                        </div>
                        <StatusBadge domain="order" status={o.status} />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatCurrency(Number(o.totalAmount))}
                        </span>
                        <StatusBadge domain="payment" status={o.paymentStatus} />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => setInspectingOrder(o)}
                      >
                        Inspect Order
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-text-muted uppercase tracking-wider">
                        <th className="py-3 pr-4">Order #</th>
                        <th className="py-3 pr-4">Customer</th>
                        <th className="py-3 pr-4">Items</th>
                        <th className="py-3 pr-4">Total</th>
                        <th className="py-3 pr-4">Payment</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Date</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-light">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-muted/35">
                          <td className="py-3 pr-4 font-mono font-bold text-primary">
                            {o.orderNumber}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="block font-semibold text-foreground">
                              {o.customer?.name}
                            </span>
                            <span className="text-text-muted">
                              {o.customer?.email}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-text-secondary tabular-nums">
                            {o.items?.length ?? 0}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-foreground tabular-nums whitespace-nowrap">
                            {formatCurrency(Number(o.totalAmount))}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge
                              domain="payment"
                              status={o.paymentStatus}
                            />
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge domain="order" status={o.status} />
                          </td>
                          <td className="py-3 pr-4 text-text-muted whitespace-nowrap">
                            {formatDate(o.createdAt)}
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => setInspectingOrder(o)}
                            >
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  className="mt-4"
                  page={orderPage}
                  totalPages={orderTotalPages}
                  totalItems={orderTotal}
                  onPageChange={setOrderPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── SELLERS ─────────────────────────────────────────────────────────── */}
      {activeTab === "sellers" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Seller Verification Pipeline</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Unverified apothecaries remain hidden from public shop routes
                  until approved.
                </p>
              </div>
              <div
                role="group"
                aria-label="Filter sellers by verification"
                className="flex flex-wrap gap-2"
              >
                {[
                  { id: "all", label: "All" },
                  { id: "false", label: "Pending" },
                  { id: "true", label: "Verified" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={sellerFilter === f.id}
                    onClick={() => {
                      setSellerFilter(f.id as "all" | "false" | "true");
                      setSellerPage(1);
                    }}
                    className={cn(
                      "min-h-9 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      sellerFilter === f.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-text-secondary hover:border-border-strong",
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {sellersLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                ))}
              </div>
            ) : sellersError ? (
              <ErrorState
                title="Could not load sellers"
                message={sellersError}
                onRetry={() => void loadSellers()}
              />
            ) : sellers.length === 0 ? (
              <EmptyState
                icon={Store}
                title="No seller profiles found"
                description="Seller applications will appear here for review."
              />
            ) : (
              <>
                {sellers.map((seller) => (
                  <div
                    key={seller.id}
                    className="flex flex-col gap-4 rounded-2xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white">
                        {seller.storeName?.[0]?.toUpperCase() ?? "S"}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground">
                            {seller.storeName}
                          </span>
                          <StatusBadge
                            domain="verification"
                            status={seller.isVerified ? "VERIFIED" : "PENDING"}
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {seller.user?.name} · {seller.user?.email} ·{" "}
                          {seller._count?.products ?? 0} products
                        </p>
                        {seller.bio && (
                          <p className="mt-1 line-clamp-1 text-xs text-text-muted">
                            {seller.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {seller.user?.id && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={impersonating === seller.user.id}
                          onClick={() =>
                            setConfirmState({
                              title: `Impersonate ${seller.user.name}?`,
                              description:
                                "You will enter a logged impersonation session as this seller. Use the bottom banner to exit anytime.",
                              confirmLabel: "Start Impersonation",
                              run: () =>
                                handleImpersonate(
                                  seller.user.id,
                                  seller.user.name,
                                ),
                            })
                          }
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          Impersonate
                        </Button>
                      )}

                      {seller.isVerified ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() =>
                            setConfirmState({
                              title: `Revoke verification for ${seller.storeName}?`,
                              description:
                                "Their products will immediately be hidden from the public storefront and checkout.",
                              confirmLabel: "Revoke Verification",
                              tone: "destructive",
                              run: () => handleVerifySeller(seller.id, false),
                            })
                          }
                        >
                          Revoke
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            void handleVerifySeller(seller.id, true)
                          }
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Verify Store
                        </Button>
                      )}
                    </div>
                  </div>
                ))}

                <Pagination
                  className="pt-4"
                  page={sellerPage}
                  totalPages={sellerTotalPages}
                  totalItems={sellerTotal}
                  onPageChange={setSellerPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── PRODUCTS ────────────────────────────────────────────────────────── */}
      {activeTab === "products" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Catalog Moderation</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {productTotal} non-archived formulations across all sellers.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Search catalog products"
                    placeholder="Title, store, category…"
                    value={productQuery}
                    onChange={(e) => {
                      setProductQuery(e.target.value);
                      setProductPage(1);
                    }}
                    className="pl-9 sm:w-56"
                  />
                </div>
                <Select
                  aria-label="Filter products by status"
                  value={productStatusFilter}
                  onChange={(e) => {
                    setProductStatusFilter(e.target.value);
                    setProductPage(1);
                  }}
                  className="sm:w-40"
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                  <option value="OUT_OF_STOCK">Out of stock</option>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {productsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : productsError ? (
              <ErrorState
                title="Could not load catalog"
                message={productsError}
                onRetry={() => void loadProducts()}
              />
            ) : products.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No matching formulations"
                description="Try clearing the search query or status filter."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-text-muted uppercase tracking-wider">
                        <th className="py-3 pr-4">Formulation</th>
                        <th className="py-3 pr-4">Apothecary</th>
                        <th className="py-3 pr-4">Price</th>
                        <th className="py-3 pr-4">Stock</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-light">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-muted/35">
                          <td className="py-3 pr-4">
                            <span className="block font-semibold text-foreground">
                              {p.title}
                            </span>
                            <span className="text-text-muted">
                              {p.category?.name || "Uncategorized"} ·{" "}
                              {p._count?.reviews ?? 0} reviews
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span className="block font-medium text-foreground">
                              {p.seller?.storeName}
                            </span>
                            <StatusBadge
                              domain="verification"
                              status={
                                p.seller?.isVerified ? "VERIFIED" : "PENDING"
                              }
                            />
                          </td>
                          <td className="py-3 pr-4 font-semibold tabular-nums whitespace-nowrap">
                            {formatCurrency(p.discountPrice ?? p.price)}
                          </td>
                          <td className="py-3 pr-4 tabular-nums">{p.stock}</td>
                          <td className="py-3 pr-4">
                            <StatusBadge domain="product" status={p.status} />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                href={`/shop/${p.slug}`}
                                target="_blank"
                                aria-label={`Inspect ${p.title}`}
                              >
                                <ExternalLink
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                              {p.status === "ACTIVE" ? (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() =>
                                    void handleProductModeration(p.id, {
                                      status: "DRAFT",
                                    })
                                  }
                                >
                                  Unpublish
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() =>
                                    void handleProductModeration(p.id, {
                                      status: "ACTIVE",
                                    })
                                  }
                                >
                                  Set Active
                                </Button>
                              )}
                              <Button
                                variant="destructive"
                                size="icon-xs"
                                aria-label={`Archive ${p.title}`}
                                onClick={() =>
                                  setConfirmState({
                                    title: `Archive "${p.title}"?`,
                                    description:
                                      "Archived products are removed from storefront and search while preserving historical orders.",
                                    confirmLabel: "Archive Product",
                                    tone: "destructive",
                                    run: () =>
                                      handleProductModeration(p.id, {
                                        archive: true,
                                      }),
                                  })
                                }
                              >
                                <Trash2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  className="mt-4"
                  page={productPage}
                  totalPages={productTotalPages}
                  totalItems={productTotal}
                  onPageChange={setProductPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── REVIEWS ─────────────────────────────────────────────────────────── */}
      {activeTab === "reviews" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Review Moderation</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {reviewTotal} submitted reviews · verified-purchase badge
                  reflects real order provenance.
                </p>
              </div>
              <div className="relative sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search reviews by product, reviewer, or text"
                  placeholder="Search reviews…"
                  value={reviewQuery}
                  onChange={(e) => {
                    setReviewQuery(e.target.value);
                    setReviewPage(1);
                  }}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {reviewsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                ))}
              </div>
            ) : reviewsError ? (
              <ErrorState
                title="Could not load reviews"
                message={reviewsError}
                onRetry={() => void loadReviews()}
              />
            ) : reviews.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="No reviews found"
                description="Verified buyer reviews will appear here for moderation."
              />
            ) : (
              <>
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/25 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StarRating rating={rev.rating} size={13} />
                        {rev.isVerified && (
                          <Badge variant="success">Verified Purchase</Badge>
                        )}
                        <span className="text-xs text-text-muted">
                          {formatDate(rev.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {rev.product?.title || "Product"}
                        {rev.product?.seller?.storeName && (
                          <span className="ml-2 text-xs font-normal text-text-secondary">
                            by {rev.product.seller.storeName}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-text-secondary">
                        By {rev.user?.name || "Customer"} ({rev.user?.email})
                      </p>
                      {rev.comment && (
                        <p className="text-sm text-foreground leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {rev.product?.slug && (
                        <Button
                          variant="outline"
                          size="xs"
                          href={`/shop/${rev.product.slug}`}
                          target="_blank"
                        >
                          View Product
                        </Button>
                      )}
                      <Button
                        variant="destructive"
                        size="xs"
                        onClick={() =>
                          setConfirmState({
                            title: "Delete this review?",
                            description:
                              "This permanently removes the review from the product page and logs the moderation action.",
                            confirmLabel: "Delete Review",
                            tone: "destructive",
                            run: () => handleDeleteReview(rev.id),
                          })
                        }
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}

                <Pagination
                  className="pt-4"
                  page={reviewPage}
                  totalPages={reviewTotalPages}
                  totalItems={reviewTotal}
                  onPageChange={setReviewPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── USERS ───────────────────────────────────────────────────────────── */}
      {activeTab === "users" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Member Directory</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {userTotal} users total · manage roles, bans, and audited
                  impersonation.
                </p>
              </div>
              <div className="relative sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search users by name or email"
                  placeholder="Search name or email…"
                  value={userQuery}
                  onChange={(e) => {
                    setUserQuery(e.target.value);
                    setUserPage(1);
                  }}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {usersLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : usersError ? (
              <ErrorState
                title="Could not load users"
                message={usersError}
                onRetry={() => void loadUsers()}
              />
            ) : users.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No users found"
                description="Try clearing your search query."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-text-muted uppercase tracking-wider">
                        <th className="py-3 pr-4">User</th>
                        <th className="py-3 pr-4">Role</th>
                        <th className="py-3 pr-4">Store</th>
                        <th className="py-3 pr-4">Orders</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-light">
                      {users.map((u) => {
                        const isSelf = u.id === session?.user?.id;
                        const roleLower = String(u.role ?? "customer").toLowerCase();
                        return (
                          <tr key={u.id} className="hover:bg-muted/35">
                            <td className="py-3.5 pr-4">
                              <span className="block font-semibold text-foreground">
                                {u.name}
                              </span>
                              <span className="text-text-muted">{u.email}</span>
                              {u.banned && (
                                <Badge variant="destructive" className="ml-2">
                                  Banned
                                </Badge>
                              )}
                            </td>
                            <td className="py-3.5 pr-4">
                              <Badge
                                variant={
                                  roleLower === "admin"
                                    ? "warning"
                                    : roleLower === "seller"
                                      ? "default"
                                      : "secondary"
                                }
                              >
                                {u.role}
                              </Badge>
                            </td>
                            <td className="py-3.5 pr-4 text-text-secondary">
                              {u.sellerProfile?.storeName ?? "—"}
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums text-text-secondary">
                              {u._count?.orders ?? 0}
                            </td>
                            <td className="py-3.5 text-right">
                              {isSelf ? (
                                <span className="text-text-muted">You</span>
                              ) : (
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {roleLower !== "admin" && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="xs"
                                      loading={impersonating === u.id}
                                      onClick={() =>
                                        setConfirmState({
                                          title: `Impersonate ${u.name}?`,
                                          description:
                                            "This starts a logged impersonation session as this user.",
                                          confirmLabel: "Impersonate",
                                          run: () =>
                                            handleImpersonate(u.id, u.name),
                                        })
                                      }
                                    >
                                      <Eye
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      Impersonate
                                    </Button>
                                  )}

                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    onClick={() =>
                                      setConfirmState({
                                        title:
                                          roleLower === "admin"
                                            ? `Demote ${u.name} to customer?`
                                            : `Promote ${u.name} to administrator?`,
                                        description:
                                          roleLower === "admin"
                                            ? "This revokes administrator access immediately."
                                            : "Administrators have full platform moderation and impersonation privileges.",
                                        confirmLabel:
                                          roleLower === "admin"
                                            ? "Demote"
                                            : "Promote to Admin",
                                        tone:
                                          roleLower === "admin"
                                            ? "default"
                                            : "destructive",
                                        run: () =>
                                          handleUpdateRole(
                                            u.id,
                                            roleLower === "admin"
                                              ? "customer"
                                              : "admin",
                                          ),
                                      })
                                    }
                                  >
                                    {roleLower === "admin"
                                      ? "Demote"
                                      : "Make Admin"}
                                  </Button>

                                  <Button
                                    type="button"
                                    variant={u.banned ? "outline" : "destructive"}
                                    size="xs"
                                    onClick={() =>
                                      setConfirmState({
                                        title: u.banned
                                          ? `Lift ban for ${u.name}?`
                                          : `Suspend ${u.name}?`,
                                        description: u.banned
                                          ? "The user will regain account sign-in access."
                                          : "Suspended users cannot sign in or place orders.",
                                        confirmLabel: u.banned
                                          ? "Unban User"
                                          : "Ban User",
                                        tone: u.banned ? "default" : "destructive",
                                        run: () =>
                                          handleToggleBan(u.id, Boolean(u.banned)),
                                      })
                                    }
                                  >
                                    <Ban
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    {u.banned ? "Unban" : "Ban"}
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  className="mt-4"
                  page={userPage}
                  totalPages={userTotalPages}
                  totalItems={userTotal}
                  onPageChange={setUserPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── CATEGORIES ──────────────────────────────────────────────────────── */}
      {activeTab === "categories" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="self-start">
            <CardHeader className="border-b border-border-light pb-4">
              <CardTitle>Add Category</CardTitle>
              <p className="text-xs text-text-secondary">
                Create a curated skincare category for storefront navigation.
              </p>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleCreateCategory} className="space-y-4">
                <Field label="Category Name" required>
                  {({ id }) => (
                    <Input
                      id={id}
                      required
                      placeholder="e.g. Eye & Lip Care"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                    />
                  )}
                </Field>
                <Field label="Description">
                  {({ id }) => (
                    <Textarea
                      id={id}
                      rows={3}
                      placeholder="Short editorial summary…"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  loading={catSaving}
                  disabled={catSaving || !catName.trim()}
                  className="w-full"
                >
                  Create Category
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="border-b border-border-light pb-4">
              <CardTitle>Active Categories ({categories.length})</CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {categoriesLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full rounded-xl" />
                  ))}
                </div>
              ) : categoriesError ? (
                <ErrorState
                  title="Could not load categories"
                  message={categoriesError}
                  onRetry={() => void loadCategories()}
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/35 p-4"
                    >
                      <div className="min-w-0">
                        <span className="block font-semibold text-sm text-foreground">
                          {cat.name}
                        </span>
                        <span className="mt-0.5 block font-mono text-xs text-primary">
                          /{cat.slug}
                        </span>
                        {cat.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs text-text-secondary">
                            {cat.description}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Deactivate category ${cat.name}`}
                        className="text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
                        onClick={() =>
                          setConfirmState({
                            title: `Deactivate "${cat.name}"?`,
                            description:
                              "This hides the category from storefront filters without deleting existing products.",
                            confirmLabel: "Deactivate",
                            tone: "destructive",
                            run: () =>
                              handleDeactivateCategory(cat.id, cat.name),
                          })
                        }
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── AUDIT LOG ───────────────────────────────────────────────────────── */}
      {activeTab === "audit" && (
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Audit Trail</CardTitle>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Immutable log of administrative actions · {auditTotal} records
                </p>
              </div>
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {auditLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : auditError ? (
              <ErrorState
                title="Could not load audit trail"
                message={auditError}
                onRetry={() => void loadAudit()}
              />
            ) : auditLogs.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="No audit events yet"
                description="Actions such as seller verification, impersonation, and moderation will appear here."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-text-muted uppercase tracking-wider">
                        <th className="py-3 pr-4">Actor</th>
                        <th className="py-3 pr-4">Action</th>
                        <th className="py-3 pr-4">Target</th>
                        <th className="py-3 pr-4">Details</th>
                        <th className="py-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-light">
                      {auditLogs.map((log: any) => {
                        const isImpersonate = String(log.action ?? "").includes(
                          "impersonate",
                        );
                        return (
                          <tr key={log.id} className="hover:bg-muted/35">
                            <td className="py-3 pr-4">
                              <span className="block font-semibold text-foreground">
                                {log.actor?.name ?? "System"}
                              </span>
                              <span className="text-text-muted">
                                {log.actor?.email}
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={isImpersonate ? "ai" : "success"}
                              >
                                {log.action}
                              </Badge>
                            </td>
                            <td className="py-3 pr-4 font-mono text-text-secondary">
                              {log.target}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs text-text-muted max-w-xs truncate">
                              {log.metadata
                                ? JSON.stringify(log.metadata)
                                : "—"}
                            </td>
                            <td className="py-3 font-mono text-text-muted whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  className="mt-4"
                  page={auditPage}
                  totalPages={auditTotalPages}
                  totalItems={auditTotal}
                  onPageChange={setAuditPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {inspectingOrder && (
        <AdminOrderModal
          order={inspectingOrder}
          onClose={() => setInspectingOrder(null)}
          onOrderUpdated={(updated) => {
            setOrders((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o)),
            );
            setInspectingOrder(updated);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        onConfirm={runConfirm}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel ?? "Confirm"}
        tone={confirmState?.tone ?? "default"}
        busy={confirmBusy}
      />
    </div>
  );
}
