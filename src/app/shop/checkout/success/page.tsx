"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
} from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Skeleton } from "@/components/ui/states";
import { formatCurrency, formatDateTime, formatPaymentMethod } from "@/lib/format";

interface ConfirmedOrderItem {
  id: string;
  quantity: number;
  titleSnapshot: string | null;
  priceSnapshot: number;
  imageSnapshot: string | null;
  product?: {
    title: string;
    slug: string;
    images?: { url: string }[];
  } | null;
}

interface ConfirmedOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string | null;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  shippingAddress: string;
  contactPhone: string;
  createdAt: string;
  items: ConfirmedOrderItem[];
}

function CheckoutSuccessInner() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") || "";

  const [order, setOrder] = useState<ConfirmedOrder | null>(null);
  const [loading, setLoading] = useState(Boolean(orderNumber));

  useEffect(() => {
    if (!orderNumber) return;

    let cancelled = false;
    fetch(`/api/orders?orderNumber=${encodeURIComponent(orderNumber)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.orders) && data.orders.length > 0) {
          setOrder(data.orders[0]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 pb-20 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-10 shadow-xs space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-status-success-bg text-status-success-fg">
            <CheckCircle2 className="size-8" aria-hidden="true" />
          </div>
          <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            Order Confirmed
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Thank you for your order
          </h1>
          <p className="mt-2 max-w-md text-sm text-text-secondary">
            {order
              ? `Order ${order.orderNumber} was placed on ${formatDateTime(order.createdAt)} and has been routed to the apothecary.`
              : orderNumber
                ? `Your order reference is ${orderNumber}. View live status anytime in My Orders.`
                : "Your order has been placed successfully."}
          </p>
        </div>

        {loading ? (
          <div className="space-y-3 border-t border-border-light pt-6">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : order ? (
          <div className="space-y-6 border-t border-border-light pt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border-light bg-background p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Status &amp; Payment
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge domain="order" status={order.status} />
                  <StatusBadge domain="payment" status={order.paymentStatus} />
                </div>
                <p className="inline-flex items-center gap-1.5 text-xs text-text-secondary pt-1">
                  <Banknote className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{formatPaymentMethod(order.paymentProvider)}</span>
                </p>
              </div>

              <div className="rounded-xl border border-border-light bg-background p-4 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Delivery Destination
                </p>
                <p className="flex items-start gap-1.5 text-xs text-foreground leading-relaxed">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{order.shippingAddress}</span>
                </p>
                <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <Phone className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{order.contactPhone}</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Items in this order
              </h2>
              <div className="divide-y divide-border-light rounded-xl border border-border-light bg-background">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={
                          item.imageSnapshot ||
                          item.product?.images?.[0]?.url ||
                          "/placeholder-product.svg"
                        }
                        alt={item.titleSnapshot || item.product?.title || "Product"}
                        className="size-12 shrink-0 rounded-lg border border-border-light bg-muted object-cover"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {item.titleSnapshot || item.product?.title || "Formulation"}
                        </p>
                        <p className="text-xs text-text-muted tabular-nums">
                          Qty {item.quantity} × {formatCurrency(item.priceSnapshot)}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">
                      {formatCurrency(Number(item.priceSnapshot) * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-baseline justify-between rounded-xl bg-muted/65 px-4 py-3">
              <span className="text-sm font-semibold text-foreground">
                Total Due on Delivery
              </span>
              <span className="text-xl font-bold text-foreground tabular-nums">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-border-light pt-6 sm:flex-row sm:justify-center">
          <Button
            href={order ? `/shop/orders/${order.id}` : "/shop/orders"}
            variant="default"
          >
            <Package className="size-4" aria-hidden="true" />
            {order ? "Track This Order" : "View My Orders"}
          </Button>
          <Button href="/shop" variant="outline">
            <ShoppingBag className="size-4" aria-hidden="true" />
            Continue Shopping
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <p className="text-center text-xs text-text-muted">
          Questions about delivery or returns?{" "}
          <Link href="/contact" className="font-semibold text-primary hover:underline">
            Contact Lucent Support
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />
      <Suspense
        fallback={
          <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
            <Skeleton className="h-96 w-full rounded-2xl" />
          </main>
        }
      >
        <CheckoutSuccessInner />
      </Suspense>
      <StoreFooter />
    </div>
  );
}
