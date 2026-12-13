import {
  CheckCircle2,
  Clock,
  Package,
  RotateCcw,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  PRODUCT_STATUS_META,
  REFUND_STATUS_META,
  VERIFICATION_STATUS_META,
  getStatusMeta,
  type StatusMeta,
  type StatusTone,
} from "@/lib/format";
import type { VariantProps } from "class-variance-authority";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const TONE_TO_VARIANT: Record<StatusTone, BadgeVariant> = {
  neutral: "secondary",
  success: "success",
  warning: "warning",
  danger: "destructive",
  info: "info",
  ai: "ai",
};

export type StatusDomain = "order" | "payment" | "refund" | "product" | "verification";

const DOMAIN_MAPS: Record<StatusDomain, Record<string, StatusMeta>> = {
  order: ORDER_STATUS_META,
  payment: PAYMENT_STATUS_META,
  refund: REFUND_STATUS_META,
  product: PRODUCT_STATUS_META,
  verification: VERIFICATION_STATUS_META,
};

function StatusIcon({ domain, status }: { domain: StatusDomain; status?: string | null }) {
  const key = (status ?? "").toUpperCase();
  if (domain === "verification") {
    return key === "VERIFIED" ? (
      <ShieldCheck aria-hidden="true" />
    ) : (
      <Clock aria-hidden="true" />
    );
  }
  if (domain === "refund") {
    if (key === "REFUNDED") return <CheckCircle2 aria-hidden="true" />;
    if (key === "REJECTED") return <XCircle aria-hidden="true" />;
    return <RotateCcw aria-hidden="true" />;
  }
  if (key === "SHIPPED") return <Truck aria-hidden="true" />;
  if (key === "DELIVERED" || key === "PAID" || key === "ACTIVE") return <CheckCircle2 aria-hidden="true" />;
  if (key === "CANCELLED" || key === "FAILED" || key === "OUT_OF_STOCK") return <XCircle aria-hidden="true" />;
  if (key === "RETURN_REQUESTED") return <RotateCcw aria-hidden="true" />;
  if (key === "PROCESSING" || key === "CONFIRMED") return <Package aria-hidden="true" />;
  if (key === "AI") return <ConsultIcon aria-hidden="true" />;
  return <Clock aria-hidden="true" />;
}

export function StatusBadge({
  domain = "order",
  status,
  labelOverride,
  showIcon = true,
  className,
}: {
  domain?: StatusDomain;
  status: string | null | undefined;
  labelOverride?: string;
  showIcon?: boolean;
  className?: string;
}) {
  const meta = getStatusMeta(DOMAIN_MAPS[domain], status);
  const variant = TONE_TO_VARIANT[meta.tone];

  return (
    <Badge variant={variant} className={className} title={meta.description}>
      {showIcon && <StatusIcon domain={domain} status={status} />}
      <span>{labelOverride ?? meta.label}</span>
    </Badge>
  );
}
