"use client";

import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  Save,
  Store,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUSES,
  REFUND_STATUSES,
  REFUND_STATUS_LABELS,
} from "@/lib/orders";
import {
  formatCurrency,
  formatDateTime,
  formatPaymentMethod,
} from "@/lib/format";

export interface AdminOrderFulfillment {
  id: string;
  status: string;
  trackingNumber: string | null;
  carrier: string | null;
  cashCollectedAt: string | null;
  seller?: { storeName?: string | null } | null;
}

export interface AdminOrderItem {
  id: string;
  quantity: number;
  price?: number | null;
  priceSnapshot?: number | null;
  titleSnapshot?: string | null;
  imageSnapshot?: string | null;
  product?: {
    title?: string | null;
    images?: { url: string }[];
    seller?: { storeName?: string | null } | null;
  } | null;
}

export interface AdminOrderEvent {
  id: string;
  event: string;
  note?: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentProvider?: string | null;
  refundStatus: string;
  refundAmount?: number | null;
  refundReason?: string | null;
  refundRequestedAt?: string | null;
  refundedAt?: string | null;
  returnReason?: string | null;
  returnRequestedAt?: string | null;
  cancelReason?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  subtotal?: number | null;
  shippingFee?: number | null;
  totalAmount: number;
  shippingAddress: string;
  contactPhone?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  customer?: { name?: string | null; email?: string | null } | null;
  items?: AdminOrderItem[];
  fulfillments?: AdminOrderFulfillment[];
  events?: AdminOrderEvent[];
}

interface AdminOrderModalProps {
  order: AdminOrder;
  onClose: () => void;
  onOrderUpdated: (updatedOrder: AdminOrder) => void;
}

export function AdminOrderModal({ order, onClose, onOrderUpdated }: AdminOrderModalProps) {
  const [status, setStatus] = useState(order.status || "PENDING");
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus || "UNPAID");
  const [refundStatus, setRefundStatus] = useState(order.refundStatus || "NONE");
  const [refundAmount, setRefundAmount] = useState(
    order.refundAmount != null ? String(order.refundAmount) : String(order.totalAmount ?? ""),
  );
  const [carrier, setCarrier] = useState(order.carrier || "");
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || "");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        orderId: order.id,
        status,
        paymentStatus,
        refundStatus,
        carrier,
        trackingNumber,
        note: adminNote.trim() || undefined,
      };
      if (refundStatus === "REFUNDED" && refundAmount.trim() !== "") {
        payload.refundAmount = Number(refundAmount);
      }

      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update order");
      }

      if (data?.status) setStatus(data.status);
      if (data?.paymentStatus) setPaymentStatus(data.paymentStatus);
      if (data?.refundStatus) setRefundStatus(data.refundStatus);
      if (data?.refundAmount != null) setRefundAmount(String(data.refundAmount));
      if (data?.carrier !== undefined) setCarrier(data.carrier || "");
      if (data?.trackingNumber !== undefined) setTrackingNumber(data.trackingNumber || "");
      setFeedback({ type: "success", text: "Order updated and synchronized." });
      setAdminNote("");
      onOrderUpdated(data);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update order",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={Boolean(order)}
      onClose={onClose}
      title={`Order #${order.orderNumber}`}
      description={`Placed ${formatDateTime(order.createdAt)} · ${formatPaymentMethod(order.paymentProvider)}`}
      maxWidthClass="max-w-4xl"
      dismissOnBackdrop={false}
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge domain="order" status={order.status} />
          <StatusBadge domain="payment" status={order.paymentStatus} showIcon={false} />
          {order.refundStatus !== "NONE" && (
            <StatusBadge domain="refund" status={order.refundStatus} />
          )}
        </div>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "success"
                ? "flex items-center gap-2 rounded-xl border border-primary/25 bg-status-success-bg px-3.5 py-2.5 text-xs font-semibold text-status-success-fg"
                : "flex items-center gap-2 rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-3.5 py-2.5 text-xs font-semibold text-status-danger-fg"
            }
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Admin Order & Refund Controls */}
        <div className="space-y-4 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
            <Truck className="size-4" aria-hidden="true" />
            <span>Order Status &amp; Logistics</span>
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Order Status">
              {({ id }) => (
                <Select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {ORDER_STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Payment Status">
              {({ id }) => (
                <Select
                  id={id}
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                >
                  {PAYMENT_STATUSES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Refund Status">
              {({ id }) => (
                <Select
                  id={id}
                  value={refundStatus}
                  onChange={(e) => setRefundStatus(e.target.value)}
                >
                  {REFUND_STATUSES.map((r) => (
                    <option key={r} value={r}>
                      {REFUND_STATUS_LABELS[r] ?? r}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Logistics Carrier">
              {({ id }) => (
                <Input
                  id={id}
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  placeholder="e.g. Nepal Express"
                />
              )}
            </Field>
            <Field label="Tracking Waybill #">
              {({ id }) => (
                <Input
                  id={id}
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. TRK-983021"
                />
              )}
            </Field>
            {refundStatus === "REFUNDED" && (
              <Field label="Refund Amount (NPR)">
                {({ id }) => (
                  <Input
                    id={id}
                    type="number"
                    min={0}
                    max={Number(order.totalAmount)}
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                  />
                )}
              </Field>
            )}
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field label="Audit Note (optional)">
                {({ id }) => (
                  <Input
                    id={id}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Internal audit note for timeline..."
                  />
                )}
              </Field>
            </div>
            <Button onClick={handleSave} loading={saving} size="default">
              <Save className="size-4" aria-hidden="true" />
              Save Changes
            </Button>
          </div>
        </div>

        {/* Per-Seller Fulfillments */}
        {order.fulfillments && order.fulfillments.length > 0 && (
          <div>
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
              <Store className="size-4 text-primary" aria-hidden="true" />
              <span>Seller Shipments ({order.fulfillments.length})</span>
            </h3>
            <div className="divide-y divide-border-light rounded-2xl border border-border bg-card">
              {order.fulfillments.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {f.seller?.storeName || "Seller"}
                    </p>
                    <p className="text-text-secondary">
                      {f.trackingNumber
                        ? `${f.carrier ? `${f.carrier} · ` : ""}${f.trackingNumber}`
                        : "No tracking assigned"}
                      {f.cashCollectedAt
                        ? ` · COD collected ${formatDateTime(f.cashCollectedAt)}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge domain="order" status={f.status} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Return / Cancellation Details */}
        {(order.returnReason || order.refundReason || order.cancelReason) && (
          <div className="rounded-2xl border border-border bg-muted/50 p-4 text-xs space-y-1.5">
            {order.returnReason && (
              <p className="text-text-secondary">
                <span className="font-semibold text-foreground">Return reason:</span>{" "}
                {order.returnReason}
                {order.returnRequestedAt ? ` (${formatDateTime(order.returnRequestedAt)})` : ""}
              </p>
            )}
            {order.refundReason && (
              <p className="text-text-secondary">
                <span className="font-semibold text-foreground">Refund reason:</span>{" "}
                {order.refundReason}
                {order.refundRequestedAt ? ` (${formatDateTime(order.refundRequestedAt)})` : ""}
              </p>
            )}
            {order.refundedAt && (
              <p className="font-semibold text-primary">
                Refunded {order.refundAmount != null ? formatCurrency(order.refundAmount) : ""} on{" "}
                {formatDateTime(order.refundedAt)}
              </p>
            )}
            {order.cancelReason && (
              <p className="text-status-danger-fg">
                <span className="font-semibold">Cancellation reason:</span> {order.cancelReason}
              </p>
            )}
          </div>
        )}

        {/* Ordered Items */}
        <div>
          <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
            <Package className="size-4 text-primary" aria-hidden="true" />
            <span>Order Items ({order.items?.length || 0})</span>
          </h3>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {order.items?.map((item) => {
              const title = item.titleSnapshot || item.product?.title || "Formulation";
              const unitPrice = Number(item.priceSnapshot ?? item.price ?? 0);
              const img = item.imageSnapshot || item.product?.images?.[0]?.url;

              return (
                <div key={item.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img || "/placeholder-product.svg"}
                        alt={title}
                        className="size-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{title}</p>
                      {item.product?.seller?.storeName && (
                        <p className="text-xs font-medium text-primary">
                          {item.product.seller.storeName}
                        </p>
                      )}
                      <p className="text-xs text-text-secondary">
                        {formatCurrency(unitPrice)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                    {formatCurrency(unitPrice * (item.quantity || 1))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Customer & Totals */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2.5 rounded-2xl border border-border bg-card p-4 text-xs">
            <h3 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-foreground">
              <User className="size-4 text-primary" aria-hidden="true" />
              <span>Customer &amp; Delivery</span>
            </h3>
            <p className="text-sm font-semibold text-foreground">
              {order.customer?.name || "Customer"}
            </p>
            <p className="flex items-center gap-2 text-text-secondary">
              <Mail className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{order.customer?.email || "No email"}</span>
            </p>
            {order.contactPhone && (
              <p className="flex items-center gap-2 text-text-secondary">
                <Phone className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <a href={`tel:${order.contactPhone}`} className="font-medium text-primary hover:underline">
                  {order.contactPhone}
                </a>
              </p>
            )}
            <p className="flex items-start gap-2 pt-1 text-text-secondary">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="whitespace-pre-line">{order.shippingAddress}</span>
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-xs">
            <h3 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-foreground">
              <CreditCard className="size-4 text-primary" aria-hidden="true" />
              <span>Payment Breakdown</span>
            </h3>
            <div className="flex justify-between text-text-secondary">
              <span>Method</span>
              <span className="font-semibold text-foreground">
                {formatPaymentMethod(order.paymentProvider)}
              </span>
            </div>
            {order.paidAt && (
              <div className="flex justify-between text-text-secondary">
                <span>Paid at</span>
                <span>{formatDateTime(order.paidAt)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border-light pt-2 text-text-secondary">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {formatCurrency(Number(order.subtotal || order.totalAmount))}
              </span>
            </div>
            <div className="flex justify-between text-text-secondary">
              <span>Delivery</span>
              <span className="tabular-nums">
                {Number(order.shippingFee) > 0
                  ? formatCurrency(Number(order.shippingFee))
                  : "Included"}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-foreground">
              <span>Grand Total</span>
              <span className="tabular-nums text-primary-deep">
                {formatCurrency(Number(order.totalAmount))}
              </span>
            </div>
          </div>
        </div>

        {/* Timeline */}
        {order.events && order.events.length > 0 && (
          <div>
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
              <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>Order Event Log</span>
            </h3>
            <div className="space-y-1.5">
              {order.events.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-border-light bg-background px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                >
                  <span className="font-medium text-foreground">{e.note || e.event}</span>
                  <span className="flex items-center gap-1 text-muted-foreground shrink-0">
                    <Calendar className="size-3" aria-hidden="true" />
                    {formatDateTime(e.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
