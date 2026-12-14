"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Breadcrumb, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/format";
import { validateNepaliPhone } from "@/lib/utils";
import type { DeliveryLocation } from "@/lib/geo";
import { cn } from "@/lib/utils";

const DeliveryMap = dynamic(
  () => import("@/components/delivery-map"),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 sm:h-[300px] w-full rounded-2xl border border-border bg-muted flex items-center justify-center text-xs text-text-muted">
        Loading delivery map…
      </div>
    ),
  },
);

interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  effectivePrice: number;
  inStock: boolean;
  unavailableReason: string | null;
  product: {
    id: string;
    title: string;
    slug: string;
    images?: { url: string }[];
  };
}

interface SavedAddress {
  id: string;
  label: string | null;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [total, setTotal] = useState(0);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const idempotencyKeyRef = useRef<string | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    contactPhone: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    notes: "",
    saveToAddressBook: true,
    addressLabel: "Home",
  });
  const [deliveryLocation, setDeliveryLocation] = useState<DeliveryLocation | null>(null);

  const applySavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    setForm((prev) => ({
      ...prev,
      fullName: addr.fullName,
      contactPhone: addr.phone,
      address: addr.address,
      city: addr.city,
      state: addr.state || "",
      postalCode: addr.postalCode || "",
    }));
    if (addr.latitude !== null && addr.longitude !== null) {
      setDeliveryLocation({
        latitude: addr.latitude,
        longitude: addr.longitude,
        address: addr.address,
        city: addr.city,
        state: addr.state || "",
        postalCode: addr.postalCode || "",
        displayName: `${addr.address}, ${addr.city}`,
      });
    } else {
      setDeliveryLocation(null);
    }
    setFieldErrors({});
  };

  const loadCheckout = useCallback(async () => {
    try {
      const [cartRes, addrRes, profileRes] = await Promise.allSettled([
        fetch("/api/cart"),
        fetch("/api/addresses"),
        fetch("/api/profile"),
      ]);
      setLoadError(null);

      if (cartRes.status === "fulfilled") {
        if (cartRes.value.status === 401) {
          setUnauthorized(true);
          return;
        }
        if (!cartRes.value.ok) {
          throw new Error("Could not load your bag.");
        }
        const cartData = await cartRes.value.json();
        setCartItems(cartData.items ?? []);
        setTotal(Number(cartData.total ?? 0));
      } else {
        throw new Error("Could not connect to bag service.");
      }

      let defaultApplied = false;
      if (addrRes.status === "fulfilled" && addrRes.value.ok) {
        const addresses: SavedAddress[] = await addrRes.value.json();
        setSavedAddresses(Array.isArray(addresses) ? addresses : []);
        if (Array.isArray(addresses) && addresses.length > 0) {
          const def = addresses.find((a) => a.isDefault) ?? addresses[0];
          applySavedAddress(def);
          defaultApplied = true;
        }
      }

      if (!defaultApplied && profileRes.status === "fulfilled" && profileRes.value.ok) {
        const profile = await profileRes.value.json();
        setForm((prev) => ({
          ...prev,
          fullName: prev.fullName || profile.name || "",
          contactPhone: prev.contactPhone || profile.phone || "",
        }));
      }
    } catch {
      setLoadError("Unable to load checkout right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  const handleMapSelect = (loc: DeliveryLocation) => {
    setDeliveryLocation(loc);
    setForm((prev) => ({
      ...prev,
      address: loc.address || prev.address || loc.displayName,
      city: loc.city || prev.city,
      state: loc.state || prev.state,
      postalCode: loc.postalCode || prev.postalCode,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.address;
      delete next.city;
      return next;
    });
  };

  const blockedItems = cartItems.filter(
    (item) => !item.inStock || Boolean(item.unavailableReason),
  );
  const totalUnits = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!form.fullName.trim()) {
      errors.fullName = "Recipient name is required.";
    }
    if (!form.contactPhone.trim()) {
      errors.contactPhone = "Delivery phone number is required.";
    } else if (!validateNepaliPhone(form.contactPhone.trim())) {
      errors.contactPhone =
        "Enter a valid Nepali phone number (e.g., +977-98XXXXXXXX).";
    }
    if (!form.address.trim() || form.address.trim().length < 4) {
      errors.address = "Enter a full street address or landmark.";
    }
    if (!form.city.trim()) {
      errors.city = "City is required.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || blockedItems.length > 0) return;

    setSubmitError(null);
    if (!validate()) {
      toast({
        tone: "error",
        title: "Check delivery details",
        description: "Please review highlighted fields before placing your order.",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Optional save to address book when entering a new address
      if (!selectedAddressId && form.saveToAddressBook) {
        const saveRes = await fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: form.addressLabel.trim() || "Home",
            fullName: form.fullName.trim(),
            phone: form.contactPhone.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state.trim() || undefined,
            postalCode: form.postalCode.trim() || undefined,
            latitude: deliveryLocation?.latitude,
            longitude: deliveryLocation?.longitude,
            isDefault: savedAddresses.length === 0,
          }),
        });
        if (!saveRes.ok) {
          // Do not block checkout if saving to address book fails, just notify quietly
          toast({
            tone: "info",
            title: "Address not saved to address book",
            description: "Your order will still use this delivery address.",
          });
        }
      }

      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `cod-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }

      const fullAddress = [
        `${form.fullName.trim()}`,
        form.address.trim(),
        form.city.trim(),
        form.state.trim(),
        form.postalCode.trim(),
      ]
        .filter(Boolean)
        .join(", ");

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          items: cartItems.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
          })),
          shippingAddress: fullAddress,
          contactPhone: form.contactPhone.trim(),
          notes: form.notes.trim() || undefined,
          paymentMethod: "cod",
          ...(deliveryLocation
            ? {
                latitude: deliveryLocation.latitude,
                longitude: deliveryLocation.longitude,
              }
            : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        idempotencyKeyRef.current = null;
        setSubmitError(data.error || "Failed to place order. Please review your details.");
        return;
      }

      window.dispatchEvent(new Event("cart-updated"));
      const orderNum = data?.order?.orderNumber;
      router.push(
        orderNum
          ? `/shop/checkout/success?order=${encodeURIComponent(orderNum)}`
          : "/shop/checkout/success",
      );
    } catch {
      setSubmitError("Network error while placing order. You can safely retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-20 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: "Bag", href: "/shop/cart" },
            { label: "Checkout" },
          ]}
          className="mb-4"
        />

        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Checkout
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Confirm your delivery address and place your Cash on Delivery order.
            </p>
          </div>
          <Button href="/shop/cart" variant="outline" size="sm">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Edit Bag
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-5">
              <Skeleton className="h-44 w-full rounded-2xl" />
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-72 w-full rounded-2xl" />
            </div>
          </div>
        ) : unauthorized ? (
          <EmptyState
            icon={Lock}
            title="Sign in to complete checkout"
            description="Please sign in so we can link your order, delivery address, and tracking updates to your account."
            action={
              <Button href="/sign-in?callbackUrl=%2Fshop%2Fcheckout" variant="default">
                Sign In to Continue
              </Button>
            }
          />
        ) : loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError(null);
              void loadCheckout();
            }}
          />
        ) : cartItems.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your bag is empty"
            description="Add botanical formulations to your bag before checking out."
            action={
              <Button href="/shop" variant="default">
                Browse Catalog
              </Button>
            }
          />
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Mobile Order Summary Accordion */}
            <div className="lg:hidden">
              <details className="rounded-2xl border border-border bg-card p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground">
                  <span className="inline-flex items-center gap-2">
                    <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
                    Order Summary ({totalUnits} {totalUnits === 1 ? "item" : "items"})
                  </span>
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <span>{formatCurrency(total)}</span>
                    <ChevronDown className="size-4 text-text-muted" aria-hidden="true" />
                  </span>
                </summary>
                <div className="mt-4 space-y-2.5 border-t border-border-light pt-3 text-xs">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary line-clamp-1">
                        {item.quantity} × {item.product.title}
                      </span>
                      <span className="font-semibold text-foreground tabular-nums shrink-0">
                        {formatCurrency(item.effectivePrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            </div>

            {/* Left Column: Address + Payment */}
            <div className="lg:col-span-7 space-y-6">
              {blockedItems.length > 0 && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-2xl border border-status-danger-fg/25 bg-status-danger-bg p-4 text-sm text-status-danger-fg"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Bag items require adjustment</p>
                      <p className="mt-0.5 text-xs">
                        One or more items in your bag are out of stock or unavailable.
                      </p>
                    </div>
                  </div>
                  <Button href="/shop/cart" variant="outline" size="xs">
                    Fix in Bag
                  </Button>
                </div>
              )}

              {/* Saved Addresses */}
              {savedAddresses.length > 0 && (
                <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-lg font-semibold text-foreground">
                      Saved Addresses
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAddressId("");
                        setDeliveryLocation(null);
                        setForm((prev) => ({
                          ...prev,
                          address: "",
                          city: "",
                          state: "",
                          postalCode: "",
                        }));
                      }}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer",
                        selectedAddressId === ""
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted",
                      )}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Use a new address
                    </button>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Saved shipping addresses"
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  >
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => applySavedAddress(addr)}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                            active
                              ? "border-primary bg-primary/5 ring-2 ring-primary/15"
                              : "border-border bg-background hover:border-border-strong",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {addr.label || "Address"}
                            </span>
                            {addr.isDefault && <Badge variant="success">Default</Badge>}
                          </div>
                          <p className="mt-1 text-sm font-medium text-foreground">
                            {addr.fullName}
                          </p>
                          <p className="text-xs text-text-secondary">{addr.phone}</p>
                          <p className="mt-1 text-xs text-text-muted line-clamp-2">
                            {addr.address}, {addr.city}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Recipient & Delivery Location */}
              <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-foreground">
                    Delivery Details
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Search or tap the Nepal map to auto-fill your street location, or type it manually below.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Recipient Name" required error={fieldErrors.fullName}>
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid={invalid || undefined}
                        autoComplete="name"
                        placeholder="e.g. Aarav Shrestha"
                        value={form.fullName}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, fullName: e.target.value }));
                          if (fieldErrors.fullName) {
                            setFieldErrors((p) => ({ ...p, fullName: "" }));
                          }
                        }}
                      />
                    )}
                  </Field>

                  <Field
                    label="Contact Phone (Nepal)"
                    required
                    hint="Used by the courier upon delivery."
                    error={fieldErrors.contactPhone}
                  >
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        type="tel"
                        aria-describedby={describedBy}
                        aria-invalid={invalid || undefined}
                        autoComplete="tel"
                        placeholder="+977-98XXXXXXXX"
                        value={form.contactPhone}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, contactPhone: e.target.value }));
                          if (fieldErrors.contactPhone) {
                            setFieldErrors((p) => ({ ...p, contactPhone: "" }));
                          }
                        }}
                      />
                    )}
                  </Field>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                      Pin Delivery Location (Optional)
                    </span>
                    {deliveryLocation && (
                      <span className="text-xs font-medium text-primary">
                        Pin set ({deliveryLocation.city || "Nepal"})
                      </span>
                    )}
                  </div>
                  <DeliveryMap value={deliveryLocation} onChange={handleMapSelect} />
                </div>

                <Field label="Street Address & Landmark" required error={fieldErrors.address}>
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      aria-describedby={describedBy}
                      aria-invalid={invalid || undefined}
                      autoComplete="street-address"
                      placeholder="House number, tole, or nearby landmark"
                      value={form.address}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, address: e.target.value }));
                        if (fieldErrors.address) {
                          setFieldErrors((p) => ({ ...p, address: "" }));
                        }
                      }}
                    />
                  )}
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field label="City" required error={fieldErrors.city}>
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid={invalid || undefined}
                        autoComplete="address-level2"
                        placeholder="Kathmandu"
                        value={form.city}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, city: e.target.value }));
                          if (fieldErrors.city) {
                            setFieldErrors((p) => ({ ...p, city: "" }));
                          }
                        }}
                      />
                    )}
                  </Field>

                  <Field label="Province / District">
                    {({ id }) => (
                      <Input
                        id={id}
                        autoComplete="address-level1"
                        placeholder="Bagmati"
                        value={form.state}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, state: e.target.value }))
                        }
                      />
                    )}
                  </Field>

                  <Field label="Postal Code">
                    {({ id }) => (
                      <Input
                        id={id}
                        autoComplete="postal-code"
                        placeholder="44600"
                        value={form.postalCode}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, postalCode: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                </div>

                {!selectedAddressId && (
                  <div className="rounded-xl border border-border-light bg-muted/45 p-3.5 space-y-3">
                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={form.saveToAddressBook}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            saveToAddressBook: e.target.checked,
                          }))
                        }
                        className="size-4 accent-primary rounded"
                      />
                      Save this address to my account for future orders
                    </label>
                    {form.saveToAddressBook && (
                      <Field label="Address Label">
                        {({ id }) => (
                          <Input
                            id={id}
                            value={form.addressLabel}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, addressLabel: e.target.value }))
                            }
                            placeholder="Home, Office…"
                          />
                        )}
                      </Field>
                    )}
                  </div>
                )}

                <Field label="Delivery Instructions" hint="Optional gate code or preferred delivery window.">
                  {({ id, describedBy }) => (
                    <Textarea
                      id={id}
                      aria-describedby={describedBy}
                      rows={2}
                      value={form.notes}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      placeholder="Call upon arrival at the main gate…"
                    />
                  )}
                </Field>
              </section>

              {/* Payment Method */}
              <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3">
                <h2 className="font-serif text-lg font-semibold text-foreground">
                  Payment Method
                </h2>
                <div className="flex items-start gap-3.5 rounded-xl border border-primary/35 bg-primary/5 p-4">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Banknote className="size-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Cash on Delivery (COD)
                      </span>
                      <Badge variant="success">Available Now</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                      Pay in cash directly to the courier when your order is delivered. No online card details required.
                    </p>
                  </div>
                  <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
                </div>
              </section>
            </div>

            {/* Right Column: Desktop Summary + Submit */}
            <aside className="lg:col-span-5">
              <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-5">
                <h2 className="border-b border-border-light pb-3 font-serif text-xl font-semibold text-foreground">
                  Order Summary
                </h2>

                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground line-clamp-1">
                          {item.product.title}
                        </p>
                        <p className="text-xs text-text-muted tabular-nums">
                          Qty {item.quantity} × {formatCurrency(item.effectivePrice)}
                        </p>
                      </div>
                      <span className="font-semibold text-foreground tabular-nums shrink-0">
                        {formatCurrency(item.effectivePrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t border-border-light pt-4 text-sm text-text-secondary">
                  <div className="flex justify-between">
                    <span>Subtotal ({totalUnits} items)</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatCurrency(total)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Standard Delivery</span>
                    <span className="font-semibold text-primary">Included (NPR 0)</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between border-t border-border-light pt-4">
                  <span className="text-base font-semibold text-foreground">
                    Payable on Delivery
                  </span>
                  <span className="text-2xl font-bold text-foreground tabular-nums">
                    {formatCurrency(total)}
                  </span>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-fg"
                  >
                    {submitError}
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  loading={submitting}
                  disabled={blockedItems.length > 0}
                  className="w-full"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Place Order ({formatCurrency(total)})
                </Button>

                <div className="space-y-2 text-center text-xs text-text-muted">
                  <p className="inline-flex items-center justify-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                    Stock is verified &amp; reserved atomically upon order placement.
                  </p>
                  <p>
                    By placing an order you agree to our{" "}
                    <Link href="/terms" className="text-primary hover:underline">
                      Terms
                    </Link>{" "}
                    and{" "}
                    <Link href="/returns" className="text-primary hover:underline">
                      Returns Policy
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
