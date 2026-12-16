"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Store } from "lucide-react";
import { ImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Breadcrumb, Skeleton } from "@/components/ui/states";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { cn, getPhoneValidationError } from "@/lib/utils";

const SPECIALTIES = [
  "Cleansers & Balms",
  "Active Serums & Ampoules",
  "Barrier Moisturizers",
  "SPF & Sun Protection",
  "Herbal & Botanical Extracts",
  "Acne Treatments",
  "Face Oils & Elixirs",
  "Eye & Lip Care",
] as const;

export default function SellerProfilePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    storeName: "",
    bio: "",
    logo: "",
    banner: "",
    contactEmail: "",
    phone: "",
  });

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/seller/profile", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.id) {
            setHasProfile(true);
            setIsVerified(Boolean(data.isVerified));
            setForm({
              storeName: data.storeName || "",
              bio: data.bio || "",
              logo: data.logo || "",
              banner: data.banner || "",
              contactEmail: data.contactEmail || "",
              phone: data.phone || "",
            });
          }
        }
      } catch {
        setError("Could not load your store profile.");
      } finally {
        setLoading(false);
      }
    }
    void loadProfile();
  }, []);

  const toggleSpecialty = (spec: string) => {
    const currentBio = form.bio || "";
    const tag = `[Specialty: ${spec}]`;
    if (currentBio.includes(spec)) {
      setForm((f) => ({
        ...f,
        bio: currentBio
          .replace(tag, "")
          .replace(`Specialty: ${spec}`, "")
          .replace(/\s{2,}/g, " ")
          .trim(),
      }));
    } else {
      setForm((f) => ({
        ...f,
        bio: `${currentBio} ${tag}`.trim(),
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.storeName.trim()) {
      setError("Store name is required.");
      return;
    }

    if (form.phone.trim()) {
      const phoneError = getPhoneValidationError(form.phone);
      if (phoneError) {
        setError(phoneError);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/seller/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save store profile.");
      }

      toast({
        tone: "success",
        title: "Store profile saved",
        description: hasProfile
          ? "Your storefront details are updated."
          : "Application submitted for admin verification.",
      });
      router.push("/seller/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save store profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div>
        <Breadcrumb
          items={[
            { label: "Dashboard", href: "/seller/dashboard" },
            { label: "Store Settings" },
          ]}
          className="mb-3"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Store Settings &amp; Profile
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Manage how your apothecary appears to buyers across the Lucent
              marketplace.
            </p>
          </div>
          {hasProfile && (
            <StatusBadge
              domain="verification"
              status={isVerified ? "VERIFIED" : "PENDING"}
            />
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-primary">
                <Store className="size-4" aria-hidden="true" />
              </span>
              <CardTitle>Apothecary Details</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <Field label="Store Name" required>
              {({ id }) => (
                <Input
                  id={id}
                  required
                  placeholder="e.g. Himalayan Botanicals"
                  value={form.storeName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, storeName: e.target.value }))
                  }
                />
              )}
            </Field>

            <Field
              label="Store Bio & Formulation Philosophy"
              hint="Describe your ingredients, sourcing, and skincare approach honestly."
            >
              {({ id, describedBy }) => (
                <Textarea
                  id={id}
                  aria-describedby={describedBy}
                  rows={4}
                  placeholder="Share your formulation standards and skincare focus..."
                  value={form.bio}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bio: e.target.value }))
                  }
                />
              )}
            </Field>

            <div>
              <span className="block text-xs font-semibold text-foreground">
                Formulation Specialties
              </span>
              <div
                role="group"
                aria-label="Formulation specialties"
                className="mt-2.5 flex flex-wrap gap-2"
              >
                {SPECIALTIES.map((spec) => {
                  const active = form.bio.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSpecialty(spec)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-text-secondary hover:border-border-strong",
                      )}
                    >
                      {active && <Check className="size-3" aria-hidden="true" />}
                      {spec}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Customer Support Email">
                {({ id }) => (
                  <Input
                    id={id}
                    type="email"
                    placeholder="support@yourbrand.com"
                    value={form.contactEmail}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, contactEmail: e.target.value }))
                    }
                  />
                )}
              </Field>

              <Field label="Contact Phone">
                {({ id }) => (
                  <Input
                    id={id}
                    type="tel"
                    placeholder="+977-98XXXXXXXX"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                  />
                )}
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <CardTitle>Store Monogram / Brand Avatar</CardTitle>
            <p className="text-xs text-text-secondary">
              Displayed in the Apothecaries directory, product cards, and order
              receipts. Recommended square 400×400 px.
            </p>
          </CardHeader>
          <CardContent className="pt-5">
            <ImageUpload
              value={form.logo ? [form.logo] : []}
              onChange={(urls) =>
                setForm((f) => ({ ...f, logo: urls[0] || "" }))
              }
              maxFiles={1}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <CardTitle>Storefront Cover Banner</CardTitle>
            <p className="text-xs text-text-secondary">
              Landscape cover displayed on your apothecary detail page and
              directory card. Recommended 1200×400 px.
            </p>
          </CardHeader>
          <CardContent className="pt-5">
            <ImageUpload
              value={form.banner ? [form.banner] : []}
              onChange={(urls) =>
                setForm((f) => ({ ...f, banner: urls[0] || "" }))
              }
              maxFiles={1}
            />
          </CardContent>
        </Card>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger-fg"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="outline" href="/seller/dashboard">
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? "Saving…" : "Save Store Settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}
