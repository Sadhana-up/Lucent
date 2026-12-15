"use client";

import { useEffect, useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Truck,
  User,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import {
  ORDER_STATUS_LABELS,
  SELLER_STATUS_TRANSITIONS,
  canSellerMarkRefunded,
  type SellerOrder,
} from "@/lib/orders";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPaymentMethod,
} from "@/lib/format";

type ReasonPrompt = {
  order: SellerOrder;
  action: "reject_return" | "reject_refund" | "cancel_shipment";
  title: string;
  description: string;
  confirmLabel: string;
};

export default function SellerOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [trackingDrafts, setTrackingDrafts] = useState<
    Record<string, { trackingNumber: string; carrier: string }>
  >({});
  const [reasonPrompt, setReasonPrompt] = useState<ReasonPrompt | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonError, setReasonError] = useState("");

  async function fetchOrders() {
    setError(null);
    setPendingVerification(false);
    try {
      const res = await fetch("/api/seller/orders", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setPendingVerification(true);
        setError(data.error ?? "Your seller account is pending admin verification.");
        setOrders([]);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load orders");
      }
      setOrders(Array.isArray(data) ? data : data?.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }

  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      await fetchOrders();
    });
  }, []);

  async function handleAction(
    order: SellerOrder,
    action: string,
    extra: Record<string, unknown> = {},
  ) {
    setBusyOrderId(order.id);
    setError(null);
    try {
      const res = await fetch("/api/seller/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, action, ...extra }),
      });
      const updated = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updated.error ?? "Failed to update order");
      }

      setOrders((previous) =>
        previous.map((item) => (item.id === order.id ? { ...item, ...updated } : item)),
      );
      toast({
        tone: "success",
        title: `Updated #${order.orderNumber}`,
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update order";
      toast({ tone: "error", title: "Update failed", description: msg });
      setError(msg);
      return false;
    } finally {
      setBusyOrderId(null);
    }
  }

  function getTrackingDraft(order: SellerOrder) {
    return (
      trackingDrafts[order.id] ?? {
        trackingNumber: order.trackingNumber ?? "",
        carrier: order.carrier ?? "",
      }
    );
  }

  function updateTrackingDraft(
    order: SellerOrder,
    field: "trackingNumber" | "carrier",
    value: string,
  ) {
    const current = getTrackingDraft(order);
    setTrackingDrafts((previous) => ({
      ...previous,
      [order.id]: { ...current, [field]: value },
    }));
  }

  const submitReasonPrompt = async () => {
    if (!reasonPrompt) return;
    if (!reasonText.trim()) {
      setReasonError("Please provide a reason for this action.");
      return;
    }
    const { order, action } = reasonPrompt;
    const ok =
      action === "cancel_shipment"
        ? await handleAction(order, "set_status", { status: "CANCELLED", reason: reasonText.trim() })
        : await handleAction(order, action, { reason: reasonText.trim() });
    if (ok) {
      setReasonPrompt(null);
      setReasonText("");
      setReasonError("");
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesStatus =
      statusFilter === "ALL" ||
      order.status === statusFilter ||
      order.orderStatus === statusFilter;
    if (!matchesStatus) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      order.orderNumber.toLowerCase().includes(q) ||
      order.customer.name.toLowerCase().includes(q) ||
      order.items.some((i) => (i.titleSnapshot || i.product.title).toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Customer Orders</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage shipments, carrier tracking, COD cash collection, and return requests.
          </p>
        </div>

        {!pendingVerification && orders.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order # or customer..."
              aria-label="Search orders"
              className="w-full sm:w-56"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full sm:w-44"
            >
              <option value="ALL">All Statuses</option>
              {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4" role="status" aria-label="Loading seller orders">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex justify-between">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
              <Skeleton className="h-4 w-64" />
            </div>
          ))}
        </div>
      ) : pendingVerification ? (
        <EmptyState
          icon={ShieldAlert}
          title="Verification Pending"
          description={
            error ||
            "Your apothecary store is currently under admin review. Once verified, incoming customer orders will appear here."
          }
          action={
            <Button href="/seller/profile" variant="outline">
              Review Store Settings
            </Button>
          }
        />
      ) : error && orders.length === 0 ? (
        <ErrorState
          title="Couldn't load orders"
          message={error}
          onRetry={() => {
            setLoading(true);
            void fetchOrders();
          }}
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={orders.length === 0 ? "No customer orders yet" : "No matching orders"}
          description={
            orders.length === 0
              ? "Orders containing your verified formulations will appear here."
              : "Try clearing your search or status filter."
          }
          action={
            orders.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isExpanded = expandedOrder === order.id;
            const transitions = SELLER_STATUS_TRANSITIONS[order.status] ?? [];
            const isBusy = busyOrderId === order.id;
            const draft = getTrackingDraft(order);
            const hasReturnOrRefund =
              order.orderStatus === "RETURN_REQUESTED" ||
              order.orderStatus === "RETURNED" ||
              order.refundStatus !== "NONE";

            return (
              <Card key={order.id} className="p-0 overflow-hidden">
                <div className="flex flex-col justify-between gap-3 border-b border-border-light p-4 sm:flex-row sm:items-center sm:p-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-foreground">
                      #{order.orderNumber}
                    </span>
                    <StatusBadge domain="order" status={order.status} />
                    {order.orderStatus !== order.status && (
                      <StatusBadge
                        domain="order"
                        status={order.orderStatus}
                        labelOverride={`Order: ${ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}`}
                      />
                    )}
                    <StatusBadge domain="payment" status={order.paymentStatus} showIcon={false} />
                    <span className="text-xs text-muted-foreground">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(order.sellerSubtotal)}
                    </span>

                    {transitions.length > 0 && (
                      <select
                        value={order.status}
                        disabled={isBusy}
                        aria-label={`Update shipment status for ${order.orderNumber}`}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (next === "CANCELLED") {
                            setReasonText("");
                            setReasonError("");
                            setReasonPrompt({
                              order,
                              action: "cancel_shipment",
                              title: `Cancel shipment for #${order.orderNumber}?`,
                              description: "Enter a reason for the buyer before cancelling.",
                              confirmLabel: "Cancel Shipment",
                            });
                            return;
                          }
                          void handleAction(order, "set_status", { status: next });
                        }}
                        className="input-field-base min-h-9 px-3 py-1 text-xs font-semibold"
                      >
                        <option value={order.status} disabled>
                          {ORDER_STATUS_LABELS[order.status] ?? order.status}
                        </option>
                        {transitions.map((st) => (
                          <option key={st} value={st}>
                            Move to: {ORDER_STATUS_LABELS[st] ?? st}
                          </option>
                        ))}
                      </select>
                    )}

                    {order.canMarkCashCollected && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleAction(order, "mark_cash_collected")}
                      >
                        Mark Cash Collected
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? `Collapse order ${order.orderNumber}` : `Expand order ${order.orderNumber}`}
                      onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="size-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="size-4" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <CardContent className="space-y-5 p-4 sm:p-6">
                    {/* Items using immutable snapshots */}
                    <div className="space-y-2.5">
                      {order.items.map((item) => {
                        const title = item.titleSnapshot || item.product.title;
                        const image =
                          item.imageSnapshot ||
                          item.product.images[0]?.url ||
                          "/placeholder-product.svg";
                        const unitPrice = item.priceSnapshot ?? item.price;

                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-4 rounded-xl border border-border-light bg-background p-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={image} alt={title} className="size-full object-cover" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {title}
                                </p>
                                <p className="text-xs text-text-secondary">
                                  Qty {item.quantity} × {formatCurrency(unitPrice)}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                              {formatCurrency(item.quantity * unitPrice)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Customer & Address */}
                    <div className="grid grid-cols-1 gap-4 border-t border-border-light pt-4 text-xs sm:grid-cols-2">
                      <div className="flex items-start gap-2.5">
                        <User className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        <div className="space-y-1">
                          <span className="block font-semibold uppercase tracking-wider text-muted-foreground">
                            Customer
                          </span>
                          <p className="text-sm font-semibold text-foreground">
                            {order.customer?.name || "Customer"}
                          </p>
                          <p className="text-text-secondary">Phone: {order.contactPhone}</p>
                          <p className="text-text-secondary">
                            Payment: {formatPaymentMethod(order.paymentProvider)}
                          </p>
                          {order.cashCollectedAt && (
                            <p className="font-medium text-primary">
                              Cash collected {formatDateTime(order.cashCollectedAt)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        <div className="space-y-1">
                          <span className="block font-semibold uppercase tracking-wider text-muted-foreground">
                            Delivery Address
                          </span>
                          <p className="whitespace-pre-line text-sm text-text-secondary">
                            {order.shippingAddress}
                          </p>
                          {order.latitude !== null && order.longitude !== null && (
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${order.latitude}&mlon=${order.longitude}#map=17/${order.latitude}/${order.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                            >
                              <MapPin className="size-3.5" aria-hidden="true" />
                              Open pinned location
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {order.notes && (
                      <p className="rounded-xl bg-background px-3.5 py-2.5 text-xs text-text-secondary">
                        <strong className="text-foreground">Buyer notes:</strong> {order.notes}
                      </p>
                    )}

                    {/* Tracking */}
                    <div className="space-y-3 border-t border-border-light pt-4">
                      <div className="flex items-center gap-2">
                        <Truck className="size-4 text-primary" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-foreground">Shipment Tracking</h3>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Carrier">
                          {({ id }) => (
                            <Input
                              id={id}
                              value={draft.carrier}
                              onChange={(e) => updateTrackingDraft(order, "carrier", e.target.value)}
                              placeholder="e.g. Nepal Express"
                            />
                          )}
                        </Field>
                        <Field label="Tracking number">
                          {({ id }) => (
                            <Input
                              id={id}
                              value={draft.trackingNumber}
                              onChange={(e) =>
                                updateTrackingDraft(order, "trackingNumber", e.target.value)
                              }
                              placeholder="e.g. NEX-987654"
                            />
                          )}
                        </Field>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy || !draft.trackingNumber.trim()}
                        onClick={() => void handleAction(order, "update_tracking", draft)}
                      >
                        Save Tracking
                      </Button>
                    </div>

                    {/* Return & Refund Workflow — checks parent order.orderStatus */}
                    {hasReturnOrRefund && (
                      <div className="space-y-3 rounded-2xl border border-border bg-background p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <RotateCcw className="size-4 text-status-warning-fg" aria-hidden="true" />
                          <h3 className="text-sm font-semibold text-foreground">Return &amp; Refund</h3>
                          <StatusBadge domain="refund" status={order.refundStatus} />
                        </div>

                        {(order.returnReason || order.refundReason) && (
                          <p className="text-xs text-text-secondary">
                            <span className="font-semibold text-foreground">Reason:</span>{" "}
                            {order.returnReason || order.refundReason}
                          </p>
                        )}
                        {order.returnRequestedAt && (
                          <p className="text-xs text-muted-foreground">
                            Requested {formatDateTime(order.returnRequestedAt)}
                          </p>
                        )}

                        {order.isMultiSeller ? (
                          <p className="text-xs text-text-secondary">
                            This order includes items from multiple apothecaries. Returns and refunds
                            are coordinated by Lucent support.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {order.orderStatus === "RETURN_REQUESTED" && (
                              <>
                                <Button
                                  variant="default"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleAction(order, "approve_return")}
                                >
                                  Approve Return
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setReasonText("");
                                    setReasonError("");
                                    setReasonPrompt({
                                      order,
                                      action: "reject_return",
                                      title: `Reject return for #${order.orderNumber}?`,
                                      description: "Provide a clear reason visible to the customer.",
                                      confirmLabel: "Reject Return",
                                    });
                                  }}
                                >
                                  Reject Return
                                </Button>
                              </>
                            )}
                            {order.refundStatus === "REQUESTED" && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleAction(order, "approve_refund")}
                                >
                                  Approve Refund
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setReasonText("");
                                    setReasonError("");
                                    setReasonPrompt({
                                      order,
                                      action: "reject_refund",
                                      title: `Decline refund for #${order.orderNumber}?`,
                                      description: "Provide a clear reason visible to the customer.",
                                      confirmLabel: "Decline Refund",
                                    });
                                  }}
                                >
                                  Decline Refund
                                </Button>
                              </>
                            )}
                            {canSellerMarkRefunded(order.refundStatus) && (
                              <Button
                                variant="default"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void handleAction(order, "mark_refunded")}
                              >
                                Mark Refunded
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(reasonPrompt)}
        onClose={() => setReasonPrompt(null)}
        title={reasonPrompt?.title ?? ""}
        description={reasonPrompt?.description}
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setReasonPrompt(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={Boolean(busyOrderId)}
              onClick={() => void submitReasonPrompt()}
            >
              {reasonPrompt?.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      >
        <Field label="Reason" required error={reasonError}>
          {({ id, describedBy, invalid }) => (
            <Textarea
              id={id}
              rows={3}
              maxLength={1000}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              placeholder="Explain why this request is declined or cancelled..."
            />
          )}
        </Field>
      </Dialog>
    </div>
  );
}
