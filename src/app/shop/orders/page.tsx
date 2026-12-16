"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Package, Truck } from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, Pagination, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import {
  formatCurrency,
  formatDate,
  formatItemCount,
  formatPaymentMethod,
} from "@/lib/format";
import { canBuyerCancelOrder, canCancelOrder } from "@/lib/orders";

interface OrderListItem {
  id: string;
  quantity: number;
  price: number;
  titleSnapshot?: string;
  priceSnapshot?: number;
  imageSnapshot?: string | null;
  product?: {
    title?: string;
    slug?: string;
    images?: { url: string }[];
  } | null;
}

interface OrderFulfillmentSummary {
  id: string;
  status: string;
  carrier: string | null;
  trackingNumber: string | null;
  seller?: { storeName: string; storeSlug: string } | null;
}

interface BuyerOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string | null;
  refundStatus: string;
  totalAmount: number;
  shippingAddress: string;
  contactPhone: string;
  createdAt: string;
  items: OrderListItem[];
  fulfillments?: OrderFulfillmentSummary[];
}

export default function OrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<BuyerOrderRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<BuyerOrderRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchOrders = useCallback(async (targetPage: number) => {
    try {
      const res = await fetch(`/api/orders?page=${targetPage}&limit=10`, { cache: "no-store" });
      if (res.status === 401) {
        setLoadError("");
        setNeedsSignIn(true);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not load your orders.");
      const list = Array.isArray(data) ? data : data?.orders || [];
      setLoadError("");
      setNeedsSignIn(false);
      setOrders(list);
      setTotalPages(typeof data?.totalPages === "number" ? Math.max(1, data.totalPages) : 1);
      setTotalItems(typeof data?.total === "number" ? data.total : list.length);
    } catch (err) {
      console.error("Failed to load orders:", err);
      setLoadError(err instanceof Error ? err.message : "Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders(page);
  }, [fetchOrders, page]);

  const confirmCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${cancelTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: "Cancelled by customer" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not cancel the order.");
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === cancelTarget.id ? { ...o, status: "CANCELLED" } : o)),
      );
      toast({
        tone: "success",
        title: `Order #${cancelTarget.orderNumber} cancelled`,
        description:
          cancelTarget.paymentStatus === "PAID"
            ? "A refund request has been recorded automatically."
            : "Reserved inventory has been released.",
      });
      setCancelTarget(null);
    } catch (err) {
      toast({
        tone: "error",
        title: "Could not cancel order",
        description: err instanceof Error ? err.message : "Please refresh and try again.",
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Orders &amp; Tracking
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Track shipments, view itemized receipts, or request returns and refunds.
            </p>
          </div>
          <Button href="/shop" variant="outline" size="sm">
            Continue Shopping
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4" role="status" aria-label="Loading orders">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-14 rounded-xl" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-56" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : needsSignIn ? (
          <EmptyState
            icon={Package}
            title="Sign in to view your orders"
            description="Access your order history, carrier tracking numbers, and return requests."
            action={
              <Button href="/sign-in?callbackUrl=/shop/orders" variant="default">
                Sign in
              </Button>
            }
          />
        ) : loadError ? (
          <ErrorState
            title="Couldn't load orders"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError("");
              void fetchOrders(page);
            }}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders yet"
            description="When you place a Cash on Delivery order, it will appear here with live shipment tracking."
            action={
              <Button href="/shop" variant="default">
                Explore Formulations
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const totalUnits = (order.items ?? []).reduce(
                (sum, item) => sum + (item.quantity || 1),
                0,
              );
              const shipmentsWithTracking = (order.fulfillments ?? []).filter(
                (f) => f.trackingNumber,
              );
              const cancelEligible = order.fulfillments?.length
                ? canBuyerCancelOrder(order.fulfillments.map((f) => f.status)) &&
                  canCancelOrder({ status: order.status, paymentStatus: order.paymentStatus })
                : canCancelOrder({ status: order.status, paymentStatus: order.paymentStatus });

              return (
                <Card key={order.id} className="p-0">
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-3 border-b border-border-light pb-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/shop/orders/${order.id}`}
                            className="font-mono text-sm font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            #{order.orderNumber}
                          </Link>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-text-secondary">
                            {formatDate(order.createdAt)}
                          </span>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-text-secondary">
                            {formatItemCount(order.items?.length ?? 0, totalUnits)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge domain="order" status={order.status} />
                        <StatusBadge domain="payment" status={order.paymentStatus} showIcon={false} />
                      </div>
                    </div>

                    <div className="mt-4 space-y-3">
                      {order.items?.map((item) => {
                        const title =
                          item.titleSnapshot || item.product?.title || "Skincare Formulation";
                        const image =
                          item.imageSnapshot ||
                          item.product?.images?.[0]?.url ||
                          "/placeholder-product.svg";
                        const unitPrice = Number(item.priceSnapshot ?? item.price ?? 0);
                        return (
                          <div key={item.id} className="flex items-center gap-3.5">
                            <div className="size-13 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={image}
                                alt={title}
                                className="size-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {title}
                              </p>
                              <p className="text-xs text-text-secondary">
                                Qty {item.quantity} × {formatCurrency(unitPrice)}
                              </p>
                            </div>
                            <p className="shrink-0 text-sm font-semibold tabular-nums whitespace-nowrap text-foreground">
                              {formatCurrency(unitPrice * item.quantity)}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {shipmentsWithTracking.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border-light bg-background px-3.5 py-2.5 text-xs text-text-secondary">
                        <Truck className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <span className="font-semibold text-foreground">Tracking:</span>
                        {shipmentsWithTracking.map((shipment, idx) => (
                          <span key={shipment.id} className="font-mono text-foreground">
                            {idx > 0 ? " · " : ""}
                            {shipment.carrier ? `${shipment.carrier}: ` : ""}
                            {shipment.trackingNumber}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 flex flex-col justify-between gap-3 border-t border-border-light pt-4 sm:flex-row sm:items-center">
                      <div className="text-xs text-text-secondary">
                        <span className="font-medium text-foreground">
                          {formatPaymentMethod(order.paymentProvider)}
                        </span>
                        <span className="mx-2 text-muted-foreground">·</span>
                        <span className="break-words">{order.shippingAddress}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <div className="text-right">
                          <span className="block text-[11px] uppercase tracking-wider text-muted-foreground">
                            Total
                          </span>
                          <span className="text-base font-bold tabular-nums whitespace-nowrap text-primary-deep">
                            {formatCurrency(order.totalAmount ?? 0)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {cancelEligible && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setCancelTarget(order)}
                            >
                              Cancel Order
                            </Button>
                          )}
                          <Button
                            href={`/shop/orders/${order.id}`}
                            variant="outline"
                            size="sm"
                            aria-label={`View details for order ${order.orderNumber}`}
                          >
                            View Order
                            <ChevronRight className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={(next) => setPage(next)}
            />
          </div>
        )}
      </main>

      <StoreFooter />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancelOrder}
        title={cancelTarget ? `Cancel order #${cancelTarget.orderNumber}?` : "Cancel order?"}
        description="Reserved inventory will be returned to stock immediately. This cannot be undone."
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        tone="destructive"
        busy={cancelling}
      />
    </div>
  );
}
