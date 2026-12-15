"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  LayoutDashboard,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  User,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Breadcrumb, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import {
  CANONICAL_SKIN_CONCERNS,
  CANONICAL_SKIN_TYPES,
  normalizeSkinType,
  parseSkinConcerns,
  serializeSkinConcerns,
} from "@/lib/taxonomy";
import { cn, getProvinceOptions, validateNepaliPhone } from "@/lib/utils";

interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string | null;
  postalCode: string | null;
  isDefault: boolean;
}

const emptyAddress = {
  label: "Home",
  fullName: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  isDefault: false,
};

export default function AccountPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { data: session, isPending } = authClient.useSession();

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profile, setProfile] = useState<{
    name: string;
    phone: string;
    skinType: string;
    concerns: string[];
  }>({
    name: "",
    phone: "",
    skinType: "",
    concerns: [],
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState({ ...emptyAddress });
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [deleteAddressTarget, setDeleteAddressTarget] = useState<Address | null>(null);
  const [deletingAddress, setDeletingAddress] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/sign-in?callbackUrl=/shop/account");
    }
  }, [isPending, session, router]);

  const userId = session?.user?.id;
  const userName = session?.user?.name ?? "";

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Could not load your profile.");
      }
      setProfileLoadError("");
      setProfile({
        name: data?.name ?? userName,
        phone: data?.phone ?? "",
        skinType: normalizeSkinType(data?.skinType) || "",
        concerns: parseSkinConcerns(data?.skinConcerns),
      });
    } catch (err) {
      setProfileLoadError(
        err instanceof Error ? err.message : "Could not load your profile.",
      );
      setProfile((prev) => ({
        ...prev,
        name: prev.name || userName,
      }));
    } finally {
      setProfileLoading(false);
    }
  }, [userId, userName]);

  const loadAddresses = useCallback(async () => {
    try {
      const res = await fetch("/api/addresses", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || "Could not load saved addresses.");
      }
      setAddressesError("");
      setAddresses(Array.isArray(json) ? json : []);
    } catch (err) {
      setAddressesError(
        err instanceof Error ? err.message : "Could not load saved addresses.",
      );
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      void loadProfile();
      void loadAddresses();
    }
  }, [userId, loadProfile, loadAddresses]);

  const toggleConcern = (concernId: string) => {
    setProfile((prev) => ({
      ...prev,
      concerns: prev.concerns.includes(concernId)
        ? prev.concerns.filter((c) => c !== concernId)
        : [...prev.concerns, concernId],
    }));
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");

    const trimmedName = profile.name.trim();
    if (!trimmedName) {
      setProfileError("Full name is required.");
      return;
    }
    const trimmedPhone = profile.phone.trim();
    if (trimmedPhone && !validateNepaliPhone(trimmedPhone)) {
      setProfileError(
        "Enter a valid Nepali phone number (e.g., +977-98XXXXXXXX) or leave it blank.",
      );
      return;
    }

    setProfileSaving(true);
    try {
      const serializedConcerns = serializeSkinConcerns(profile.concerns);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          skinType: profile.skinType,
          skinConcerns: serializedConcerns,
          ...(profile.skinType
            ? { onboardingCompleted: true, onboardingSkipped: false }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to update profile.");
      }
      toast({
        tone: "success",
        title: "Profile saved",
        description: "Your skin profile and contact settings are updated.",
      });
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to update profile.";
      setProfileError(msg);
      toast({ tone: "error", title: "Could not save profile", description: msg });
    } finally {
      setProfileSaving(false);
    }
  };

  const startNewAddress = () => {
    setEditingId("new");
    setAddressError("");
    setForm({
      ...emptyAddress,
      fullName: profile.name || session?.user?.name || "",
      phone: profile.phone || "",
    });
  };

  const startEditAddress = (address: Address) => {
    setEditingId(address.id);
    setAddressError("");
    setForm({
      label: address.label,
      fullName: address.fullName,
      phone: address.phone,
      address: address.address,
      city: address.city,
      state: address.state ?? "",
      postalCode: address.postalCode ?? "",
      isDefault: address.isDefault,
    });
  };

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddressError("");
    if (!form.fullName.trim() || !form.address.trim() || !form.city.trim()) {
      setAddressError("Please fill in recipient name, street address, and city.");
      return;
    }
    if (!validateNepaliPhone(form.phone.trim())) {
      setAddressError("Enter a valid Nepali phone number (e.g., +977-98XXXXXXXX).");
      return;
    }

    setAddressSaving(true);
    try {
      const isNew = editingId === "new";
      const res = await fetch(
        isNew ? "/api/addresses" : `/api/addresses/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to save address.");
      setEditingId(null);
      await loadAddresses();
      toast({
        tone: "success",
        title: isNew ? "Address added" : "Address updated",
      });
    } catch (err) {
      setAddressError(
        err instanceof Error ? err.message : "Failed to save address.",
      );
    } finally {
      setAddressSaving(false);
    }
  };

  const confirmDeleteAddress = async () => {
    if (!deleteAddressTarget || deletingAddress) return;
    setDeletingAddress(true);
    try {
      const res = await fetch(`/api/addresses/${deleteAddressTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Could not delete address.");
      }
      setDeleteAddressTarget(null);
      await loadAddresses();
      toast({ tone: "success", title: "Address removed" });
    } catch (err) {
      toast({
        tone: "error",
        title: "Could not delete address",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setDeletingAddress(false);
    }
  };

  const makeDefaultAddress = async (id: string) => {
    try {
      const res = await fetch(`/api/addresses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (!res.ok) throw new Error("Failed to set default address");
      await loadAddresses();
      toast({ tone: "success", title: "Default delivery address updated" });
    } catch {
      toast({ tone: "error", title: "Could not update default address" });
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    setDeleteError("");

    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: deleteConfirm,
          confirmEmail: deleteEmail,
          password: deletePassword || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete account.");
      }

      await authClient.signOut().catch(() => undefined);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete account.",
      );
      setDeletingAccount(false);
    }
  };

  if (isPending || !session?.user) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        <StoreNavbar />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-6">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-20 sm:px-6 lg:px-8 space-y-8"
      >
        <div>
          <Breadcrumb
            items={[
              { label: "Shop", href: "/shop" },
              { label: "Dashboard", href: "/shop/dashboard" },
              { label: "Account & Settings" },
            ]}
            className="mb-3"
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Account & Skin Profile
              </h1>
              <p className="mt-1 text-sm text-text-secondary">
                Manage your personal details, canonical skin taxonomy, delivery
                addresses, and account security.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" href="/shop/dashboard">
                <LayoutDashboard className="size-4" aria-hidden="true" />
                Dashboard
              </Button>
              <Button variant="outline" size="sm" href="/shop/orders">
                <Package className="size-4" aria-hidden="true" />
                Orders
              </Button>
              <Button variant="outline" size="sm" href="/shop">
                <ShoppingBag className="size-4" aria-hidden="true" />
                Shop
              </Button>
            </div>
          </div>
        </div>

        {/* Profile & Skin Taxonomy */}
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-primary">
                  <User className="size-4.5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Personal & Skin Profile</CardTitle>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Used to tailor catalog sorting, AI Consult context, and
                    routine compatibility.
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm" href="/onboarding">
                <ConsultIcon className="size-3.5 text-accent" aria-hidden="true" />
                Guided quiz
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            {profileLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-11 w-full" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <form onSubmit={saveProfile} className="space-y-5">
                {profileLoadError && (
                  <ErrorState
                    title="Profile loaded partially"
                    message={profileLoadError}
                    onRetry={() => {
                      setProfileLoading(true);
                      setProfileLoadError("");
                      void loadProfile();
                    }}
                  />
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Full Name" required>
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid={invalid || undefined}
                        required
                        maxLength={100}
                        autoComplete="name"
                        value={profile.name}
                        onChange={(e) =>
                          setProfile((p) => ({ ...p, name: e.target.value }))
                        }
                      />
                    )}
                  </Field>

                  <Field
                    label="Email Address"
                    hint="Managed by your sign-in provider."
                  >
                    {({ id, describedBy }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        type="email"
                        readOnly
                        value={session.user.email}
                        className="bg-muted text-text-secondary cursor-default"
                      />
                    )}
                  </Field>

                  <Field
                    label="Phone Number"
                    hint="Used as default for Cash on Delivery updates."
                  >
                    {({ id, describedBy }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        type="tel"
                        autoComplete="tel"
                        placeholder="+977-98XXXXXXXX"
                        value={profile.phone}
                        onChange={(e) =>
                          setProfile((p) => ({ ...p, phone: e.target.value }))
                        }
                      />
                    )}
                  </Field>

                  <Field label="Skin Type">
                    {({ id, describedBy }) => (
                      <Select
                        id={id}
                        aria-describedby={describedBy}
                        value={profile.skinType}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            skinType: e.target.value,
                          }))
                        }
                      >
                        <option value="">Select skin type</option>
                        {CANONICAL_SKIN_TYPES.map((type) => (
                          <option key={type.id} value={type.id}>
                            {type.label}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-foreground">
                    Skin Concerns
                  </span>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Select any concerns you want prioritized across product
                    discovery and recommendations.
                  </p>
                  <div
                    role="group"
                    aria-label="Skin concerns"
                    className="mt-3 flex flex-wrap gap-2"
                  >
                    {CANONICAL_SKIN_CONCERNS.map((concern) => {
                      const active = profile.concerns.includes(concern.id);
                      return (
                        <button
                          key={concern.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleConcern(concern.id)}
                          className={cn(
                            "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-text-secondary hover:border-border-strong hover:text-foreground",
                          )}
                        >
                          {active && (
                            <Check className="size-3.5" aria-hidden="true" />
                          )}
                          {concern.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {profileError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-fg"
                  >
                    {profileError}
                  </p>
                )}

                <div className="flex items-center justify-end border-t border-border-light pt-4">
                  <Button type="submit" loading={profileSaving}>
                    <Check className="size-4" aria-hidden="true" />
                    Save Profile
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Saved Addresses */}
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-primary">
                  <MapPin className="size-4.5" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>Saved Delivery Addresses</CardTitle>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Reuse saved Nepal addresses for faster COD checkout.
                  </p>
                </div>
              </div>
              {editingId === null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={startNewAddress}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add Address
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {addressesLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : addressesError ? (
              <ErrorState
                title="Could not load addresses"
                message={addressesError}
                onRetry={() => {
                  setAddressesLoading(true);
                  setAddressesError("");
                  void loadAddresses();
                }}
              />
            ) : addresses.length === 0 && editingId === null ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 px-5 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  No saved addresses yet
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  Add a home or office address to prefill checkout.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={startNewAddress}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add your first address
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {addresses.map((address) => (
                  <div
                    key={address.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-muted/35 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {address.label}
                        </span>
                        {address.isDefault && (
                          <Badge variant="success">Default</Badge>
                        )}
                      </div>
                      <p className="font-medium text-foreground">
                        {address.fullName}
                      </p>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        {[
                          address.address,
                          address.city,
                          address.state,
                          address.postalCode,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      <p className="font-mono text-xs text-text-muted tabular-nums">
                        {address.phone}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {!address.isDefault && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void makeDefaultAddress(address.id)}
                        >
                          Set default
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => startEditAddress(address)}
                        aria-label={`Edit ${address.label} address`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteAddressTarget(address)}
                        aria-label={`Delete ${address.label} address`}
                        className="text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {editingId !== null && (
              <form
                onSubmit={saveAddress}
                className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">
                    {editingId === "new" ? "New Delivery Address" : "Edit Address"}
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Address Label">
                    {({ id }) => (
                      <Input
                        id={id}
                        maxLength={40}
                        placeholder="Home, Office…"
                        value={form.label}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, label: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                  <Field label="Recipient Name" required>
                    {({ id }) => (
                      <Input
                        id={id}
                        required
                        maxLength={100}
                        value={form.fullName}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, fullName: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                  <Field label="Phone Number" required>
                    {({ id }) => (
                      <Input
                        id={id}
                        type="tel"
                        required
                        placeholder="+977-98XXXXXXXX"
                        value={form.phone}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, phone: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                  <Field label="City" required>
                    {({ id }) => (
                      <Input
                        id={id}
                        required
                        value={form.city}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, city: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                  <Field label="Province">
                    {({ id }) => (
                      <Select
                        id={id}
                        value={form.state}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, state: e.target.value }))
                        }
                      >
                        <option value="">Select province</option>
                        {getProvinceOptions(form.state).map((province) => (
                          <option key={province} value={province}>
                            {province}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Postal Code">
                    {({ id }) => (
                      <Input
                        id={id}
                        value={form.postalCode}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, postalCode: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                </div>

                <Field label="Street Address & Landmark" required>
                  {({ id }) => (
                    <Textarea
                      id={id}
                      required
                      rows={2}
                      value={form.address}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, address: e.target.value }))
                      }
                    />
                  )}
                </Field>

                <label className="inline-flex min-h-10 items-center gap-2.5 text-sm text-text-secondary cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, isDefault: e.target.checked }))
                    }
                    className="size-4 rounded accent-primary"
                  />
                  Use as my default delivery address
                </label>

                {addressError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-status-danger-fg"
                  >
                    {addressError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button type="submit" size="sm" loading={addressSaving}>
                    <Check className="size-4" aria-hidden="true" />
                    Save Address
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Danger Zone — Account Deletion */}
        <Card className="border-status-danger-fg/30">
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center gap-2.5 text-status-danger-fg">
              <AlertTriangle className="size-4.5" aria-hidden="true" />
              <CardTitle className="text-status-danger-fg">
                Delete Account
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <p className="text-sm text-text-secondary leading-relaxed max-w-2xl">
              Permanently delete your profile, saved addresses, reviews,
              routines, wishlist, bag, notifications, and sign-in access.
              Completed orders required for accounting and dispute resolution
              are retained with personal delivery details removed. Any active
              orders must be completed or cancelled first.
            </p>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setDeleteOpen(true);
                setDeleteError("");
                setDeleteConfirm("");
                setDeleteEmail(session.user.email ?? "");
                setDeletePassword("");
                setShowDeletePassword(false);
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete My Account
            </Button>
          </CardContent>
        </Card>
      </main>

      <StoreFooter />

      <ConfirmDialog
        open={Boolean(deleteAddressTarget)}
        onClose={() => {
          if (!deletingAddress) setDeleteAddressTarget(null);
        }}
        onConfirm={confirmDeleteAddress}
        title="Remove saved address?"
        description={
          deleteAddressTarget
            ? `Remove "${deleteAddressTarget.label}" (${deleteAddressTarget.address}, ${deleteAddressTarget.city}) from your address book?`
            : ""
        }
        confirmLabel="Remove address"
        tone="destructive"
        busy={deletingAddress}
      />

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!deletingAccount) setDeleteOpen(false);
        }}
        title="Delete your account permanently?"
        description="This action cannot be undone. Your sign-in access and personal data will be erased."
        maxWidthClass="max-w-md"
      >
        <form id="delete-account-form" onSubmit={handleDeleteAccount} className="space-y-4">
          <Field label='Type "DELETE" to confirm' required>
            {({ id }) => (
              <Input
                id={id}
                required
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
              />
            )}
          </Field>

          <Field label="Confirm your email" required>
            {({ id }) => (
              <Input
                id={id}
                type="email"
                required
                value={deleteEmail}
                onChange={(e) => setDeleteEmail(e.target.value)}
                placeholder={session.user.email}
              />
            )}
          </Field>

          <Field
            label="Password (for email/password accounts)"
            hint="OAuth-only accounts must have signed in within the last 15 minutes."
          >
            {({ id, describedBy }) => (
              <div className="relative">
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  type={showDeletePassword ? "text" : "password"}
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Leave blank if using Google/Apple sign-in"
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowDeletePassword((v) => !v)}
                  aria-label={showDeletePassword ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showDeletePassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </Field>

          {deleteError && (
            <p
              role="alert"
              className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-fg"
            >
              {deleteError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deletingAccount}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              loading={deletingAccount}
              disabled={deletingAccount || deleteConfirm !== "DELETE"}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete Permanently
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
