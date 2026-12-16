export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info" | "ai";

export interface StatusMeta {
  label: string;
  tone: StatusTone;
  description?: string;
}

export const ORDER_STATUS_META: Record<string, StatusMeta> = {
  PENDING: {
    label: "Pending",
    tone: "warning",
    description: "Order placed and awaiting seller confirmation.",
  },
  CONFIRMED: {
    label: "Confirmed",
    tone: "info",
    description: "Confirmed by the apothecary and queued for packing.",
  },
  PROCESSING: {
    label: "Preparing",
    tone: "info",
    description: "Formulations are being packed for dispatch.",
  },
  SHIPPED: {
    label: "Shipped",
    tone: "info",
    description: "Handed over to courier for delivery.",
  },
  DELIVERED: {
    label: "Delivered",
    tone: "success",
    description: "Delivered to your shipping address.",
  },
  CANCELLED: {
    label: "Cancelled",
    tone: "danger",
    description: "This order was cancelled.",
  },
  RETURN_REQUESTED: {
    label: "Return requested",
    tone: "warning",
    description: "Your return request is under review.",
  },
  RETURNED: {
    label: "Returned",
    tone: "neutral",
    description: "Returned items have been received.",
  },
  REFUNDED: {
    label: "Refunded",
    tone: "success",
    description: "Refund has been completed.",
  },
};

export const PAYMENT_STATUS_META: Record<string, StatusMeta> = {
  UNPAID: { label: "Pay on delivery", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  FAILED: { label: "Payment failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

export const REFUND_STATUS_META: Record<string, StatusMeta> = {
  NONE: { label: "No refund", tone: "neutral" },
  REQUESTED: { label: "Refund requested", tone: "warning" },
  APPROVED: { label: "Refund approved", tone: "info" },
  PROCESSING: { label: "Refund processing", tone: "info" },
  REFUNDED: { label: "Refunded", tone: "success" },
  REJECTED: { label: "Refund declined", tone: "danger" },
};

export const PRODUCT_STATUS_META: Record<string, StatusMeta> = {
  ACTIVE: { label: "Active", tone: "success" },
  DRAFT: { label: "Draft", tone: "neutral" },
  OUT_OF_STOCK: { label: "Out of stock", tone: "danger" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const VERIFICATION_STATUS_META: Record<string, StatusMeta> = {
  VERIFIED: { label: "Verified lab", tone: "success" },
  PENDING: { label: "Pending verification", tone: "warning" },
};

export function getStatusMeta(
  map: Record<string, StatusMeta>,
  status: string | null | undefined,
  fallbackLabel?: string,
): StatusMeta {
  if (!status) {
    return { label: fallbackLabel ?? "Unknown", tone: "neutral" };
  }
  const found = map[status.toUpperCase()];
  if (found) return found;
  const humanized = status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return { label: fallbackLabel ?? humanized, tone: "neutral" };
}

export function formatPaymentMethod(provider: string | null | undefined): string {
  if (!provider || provider.toLowerCase() === "cod") return "Cash on Delivery";
  return provider.toUpperCase();
}

export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "NPR 0";
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return `NPR ${num.toLocaleString("en-US", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatItemCount(lineCount: number, totalUnits?: number): string {
  if (typeof totalUnits === "number" && totalUnits !== lineCount) {
    return `${lineCount} ${lineCount === 1 ? "product" : "products"} · ${totalUnits} ${totalUnits === 1 ? "item" : "items"}`;
  }
  const count = typeof totalUnits === "number" ? totalUnits : lineCount;
  return `${count} ${count === 1 ? "item" : "items"}`;
}
