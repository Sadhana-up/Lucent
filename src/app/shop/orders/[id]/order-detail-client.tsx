"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Breadcrumb } from "@/components/ui/states";
import { Field, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import {
  ORDER_STATUS_META,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPaymentMethod,
} from "@/lib/format";
import {
  canBuyerCancelOrder,
  canCancelOrder,
  canRequestRefund,
  canRequestReturn,
} from "@/lib/orders";
import { cn } from "@/lib/utils";

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string | null;
  refundStatus: string;
  subtotal: number;
  shippingFee: number;
  discount: number;
  totalAmount: number;
  refundAmount: number | null;
  shippingAddress: string;
  latitude: number | null;
  longitude: number | null;
  contactPhone: string;
  notes: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  returnReason: string | null;
  refundReason: string | null;
  refundRequestedAt: string | null;
  refundedAt: string | null;
  returnRequestedAt: string | null;
  createdAt: string;
  paidAt: string | null;
  items: {
    id: string;
    quantity: number;
    price: number;
    product: {
      title: string;
      slug: string;
      image: string | null;
      seller: string;
      sellerSlug: string;
    };
  }[];
  fulfillments: {
    id: string;
    status: string;
    carrier: string | null;
    trackingNumber: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    sellerName: string;
    sellerSlug: string;
  }[];
  events: {
    id: string;
    event: string;
    note: string | null;
    createdAt: string;
  }[];
}

const TIMELINE = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

type Action = "cancel" | "request_return" | "request_refund";

export function OrderDetailClient({ order }: { order: OrderDetail }) {
  const router = useRouter();
  const { toast } = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isCancelled = order.status === "CANCELLED";
  const isPostDeliveryReturn =
    order.status === "RETURN_REQUESTED" ||
    order.status === "RETURNED" ||
    order.status === "REFUNDED";

  const timelineIndex = isPostDeliveryReturn
    ? TIMELINE.length - 1
    : TIMELINE.indexOf(order.status as (typeof TIMELINE)[number]);

  const cancelAllowed = order.fulfillments.length
    ? canBuyerCancelOrder(order.fulfillments.map((f) => f.status)) &&
      canCancelOrder({ status: order.status, paymentStatus: order.paymentStatus })
    : canCancelOrder({ status: order.status, paymentStatus: order.paymentStatus });
  const returnAllowed = canRequestReturn(order);
  const refundAllowed = canRequestRefund(order);

  const submitAction = async () => {
    if (!action) return;
    if ((action === "request_return" || action === "request_refund") && !reason.trim()) {
      setError("Please share a brief reason so we can review your request.");
      return;
    }
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Failed to update order");

      toast({
        tone: "success",
        title:
          action === "cancel"
            ? "Order cancelled"
            : action === "request_return"
              ? "Return request submitted"
              : "Refund request submitted",
      });
      setAction(null);
      setReason("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setSubmitting(false);
    }
  };

  const actionCopy: Record<Action, { title: string; hint: string; dismiss: string }> = {
    cancel: {
      title: "Cancel this order?",
      hint:
        order.paymentStatus === "PAID"
          ? "Your order will be cancelled and a refund request will be recorded."
          : "Reserved stock will be released immediately.",
      dismiss: "Keep my order",
    },
    request_return: {
      title: "Request a return",
      hint: "Explain what was damaged, mismatched, or unsatisfactory with the delivered items.",
      dismiss: "Keep delivered order",
    },
    request_refund: {
      title: "Request a refund",
      hint: "Describe why you are requesting a refund for this paid order.",
      dismiss: "Never mind",
    },
  };

  const shipmentsWithTracking = order.fulfillments.filter((f) => f.trackingNumber);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-7 sm:px-6">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Orders", href: "/shop/orders" },
            { label: `#${order.orderNumber}` },
          ]}
        />

        {/* Order Header + Status Timeline */}
        <Card className="p-0">
          <CardContent className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs text-text-secondary">
                  Placed on {formatDate(order.createdAt)}
                </p>
                <h1 className="mt-1 font-mono text-xl font-bold text-foreground sm:text-2xl">
                  Order #{order.orderNumber}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge domain="order" status={order.status} />
                {order.refundStatus !== "NONE" && (
                  <StatusBadge domain="refund" status={order.refundStatus} />
                )}
              </div>
            </div>

            {!isCancelled && (
              <ol
                aria-label="Order fulfillment progress"
                className="grid grid-cols-5 gap-1 pt-2 sm:gap-2"
              >
                {TIMELINE.map((step, index) => {
                  const done = timelineIndex >= index;
                  const meta = ORDER_STATUS_META[step];
                  const Icon =
                    step === "SHIPPED"
                      ? Truck
                      : step === "DELIVERED"
                        ? CheckCircle2
                        : index === 0
                          ? Clock
                          : Package;

                  return (
                    <li
                      key={step}
                      className="flex flex-col items-center text-center gap-1.5"
                    >
                      <div className="flex w-full items-center">
                        <div
                          className={cn(
                            "h-0.5 flex-1",
                            index === 0 ? "bg-transparent" : done ? "bg-primary" : "bg-border",
                          )}
                          aria-hidden="true"
                        />
                        <div
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                            done
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-muted text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </div>
                        <div
                          className={cn(
                            "h-0.5 flex-1",
                            index === TIMELINE.length - 1
                              ? "bg-transparent"
                              : timelineIndex > index
                                ? "bg-primary"
                                : "bg-border",
                          )}
                          aria-hidden="true"
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[11px] leading-tight",
                          done ? "font-semibold text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {meta?.label ?? step}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {isPostDeliveryReturn && (
              <div className="rounded-xl border border-status-warning-fg/25 bg-status-warning-bg px-4 py-3.5 text-sm text-status-warning-fg space-y-1">
                <p className="font-semibold flex items-center gap-2">
                  <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
                  <span>{ORDER_STATUS_META[order.status]?.label ?? order.status}</span>
                </p>
                {order.returnReason && (
                  <p className="text-xs">Return reason: {order.returnReason}</p>
                )}
                {order.returnRequestedAt && (
                  <p className="text-xs">
                    Requested {formatDateTime(order.returnRequestedAt)}
                  </p>
                )}
                {order.refundedAt && (
                  <p className="text-xs font-semibold text-status-success-fg">
                    Refunded {order.refundAmount !== null ? formatCurrency(order.refundAmount) : ""} on{" "}
                    {formatDateTime(order.refundedAt)}
                  </p>
                )}
              </div>
            )}

            {isCancelled && (
              <div className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-4 py-3.5 text-sm text-status-danger-fg space-y-1">
                <p className="font-semibold flex items-center gap-2">
                  <XCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Order cancelled</span>
                </p>
                {order.cancelledAt && (
                  <p className="text-xs">Cancelled on {formatDateTime(order.cancelledAt)}</p>
                )}
                {order.cancelReason && <p className="text-xs">Reason: {order.cancelReason}</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Per-Seller Fulfillment & Tracking */}
        {(order.fulfillments.length > 0 || order.trackingNumber) && (
          <Card className="p-0">
            <CardContent className="p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Truck className="size-4.5 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-foreground">
                  {order.fulfillments.length > 1
                    ? "Apothecary Shipments & Tracking"
                    : "Shipment & Tracking"}
                </h2>
              </div>

              {order.fulfillments.length > 0 ? (
                <div className="divide-y divide-border-light rounded-xl border border-border-light bg-background">
                  {order.fulfillments.map((shipment) => (
                    <div
                      key={shipment.id}
                      className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <Link
                          href={`/shops/${shipment.sellerSlug}`}
                          className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {shipment.sellerName}
                        </Link>
                        {shipment.trackingNumber ? (
                          <p className="mt-0.5 text-xs text-text-secondary">
                            {shipment.carrier ? `${shipment.carrier} · ` : ""}
                            <span className="font-mono font-semibold text-foreground">
                              {shipment.trackingNumber}
                            </span>
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Tracking number will appear once dispatched.
                          </p>
                        )}
                      </div>
                      <StatusBadge domain="order" status={shipment.status} />
                    </div>
                  ))}
                </div>
              ) : (
                shipmentsWithTracking.length === 0 &&
                order.trackingNumber && (
                  <p className="text-sm text-text-secondary">
                    {order.carrier ? `${order.carrier} · ` : ""}
                    <span className="font-mono font-semibold text-foreground">
                      {order.trackingNumber}
                    </span>
                  </p>
                )
              )}
            </CardContent>
          </Card>
        )}

        {/* Ordered Items + Breakdown */}
        <Card className="p-0">
          <CardContent className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-semibold text-foreground">Items Ordered</h2>
            <div className="divide-y divide-border-light">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                  <div className="size-15 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.product.image || "/placeholder-product.svg"}
                      alt={item.product.title}
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/shop/${item.product.slug}`}
                      className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {item.product.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {item.product.seller} · Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums whitespace-nowrap text-foreground">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(order.subtotal || order.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Delivery (Standard COD)</span>
                <span className="tabular-nums">
                  {order.shippingFee > 0 ? formatCurrency(order.shippingFee) : "Included"}
                </span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-border-light pt-2.5">
                <span className="font-semibold text-foreground">Total</span>
                <span className="text-lg font-bold tabular-nums text-primary-deep">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Delivery & Payment Cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Card className="p-0">
            <CardContent className="p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-foreground">Delivery Details</h2>
              </div>
              <p className="whitespace-pre-line text-sm text-text-secondary leading-relaxed">
                {order.shippingAddress}
              </p>
              <p className="text-sm text-text-secondary">
                Phone: <span className="font-medium text-foreground">{order.contactPhone}</span>
              </p>
              {order.latitude !== null && order.longitude !== null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${order.latitude}&mlon=${order.longitude}#map=17/${order.latitude}/${order.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <MapPin className="size-3.5" aria-hidden="true" />
                  View pinned location on OpenStreetMap
                </a>
              )}
              {order.notes && (
                <p className="rounded-xl bg-background px-3 py-2 text-xs text-text-secondary">
                  <span className="font-semibold text-foreground">Note:</span> {order.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="p-0">
            <CardContent className="p-5 space-y-2.5">
              <h2 className="text-base font-semibold text-foreground">Payment &amp; Refunds</h2>
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-secondary">Method</span>
                <span className="font-medium text-foreground">
                  {formatPaymentMethod(order.paymentProvider)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-secondary">Payment</span>
                <StatusBadge domain="payment" status={order.paymentStatus} showIcon={false} />
              </div>
              {order.paidAt && (
                <p className="text-xs text-muted-foreground">
                  Paid on {formatDateTime(order.paidAt)}
                </p>
              )}
              <div className="flex items-center justify-between pt-1 text-sm">
                <span className="text-text-secondary">Refund</span>
                <StatusBadge domain="refund" status={order.refundStatus} showIcon={false} />
              </div>
              {order.refundReason && (
                <p className="text-xs text-text-secondary">Reason: {order.refundReason}</p>
              )}
              {order.refundRequestedAt && (
                <p className="text-xs text-muted-foreground">
                  Requested {formatDateTime(order.refundRequestedAt)}
                </p>
              )}
              {order.refundAmount !== null && (
                <p className="text-xs font-semibold text-foreground">
                  Refund amount: {formatCurrency(order.refundAmount)}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Help / Return / Cancel Actions */}
        {(cancelAllowed || returnAllowed || refundAllowed) && (
          <Card className="p-0">
            <CardContent className="p-5 sm:p-6 space-y-4">
              <h2 className="text-base font-semibold text-foreground">Need help with this order?</h2>
              <div className="flex flex-wrap gap-2.5">
                {cancelAllowed && (
                  <Button
                    variant="destructive"
                    size="sm"
                    aria-expanded={action === "cancel"}
                    onClick={() => {
                      setAction("cancel");
                      setError("");
                    }}
                  >
                    <XCircle className="size-4" aria-hidden="true" />
                    Cancel order
                  </Button>
                )}
                {returnAllowed && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-expanded={action === "request_return"}
                    onClick={() => {
                      setAction("request_return");
                      setError("");
                    }}
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Request return
                  </Button>
                )}
                {refundAllowed && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-expanded={action === "request_refund"}
                    onClick={() => {
                      setAction("request_refund");
                      setError("");
                    }}
                  >
                    Request refund
                  </Button>
                )}
              </div>

              {action && (
                <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{actionCopy[action].title}</p>
                    <p className="mt-0.5 text-xs text-text-secondary">{actionCopy[action].hint}</p>
                  </div>
                  <Field
                    label={action === "cancel" ? "Reason (optional)" : "Reason"}
                    required={action !== "cancel"}
                    error={error}
                  >
                    {({ id, describedBy, invalid }) => (
                      <Textarea
                        id={id}
                        rows={3}
                        maxLength={1000}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        aria-describedby={describedBy}
                        aria-invalid={invalid}
                        placeholder="Share details for the apothecary or support team..."
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={action === "cancel" ? "destructive" : "default"}
                      size="sm"
                      loading={submitting}
                      onClick={() => void submitAction()}
                    >
                      Submit Request
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={submitting}
                      onClick={() => {
                        setAction(null);
                        setReason("");
                        setError("");
                      }}
                    >
                      {actionCopy[action].dismiss}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
