"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, FlaskConical, Leaf, Package } from "lucide-react";
import { ImageUpload } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Breadcrumb, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import {
  CANONICAL_SKIN_CONCERNS,
  CANONICAL_SKIN_TYPES,
  parseSkinConcerns,
  parseSkinTypeList,
  serializeSkinConcerns,
} from "@/lib/taxonomy";
import { cn, parsePrice, parseStockQuantity } from "@/lib/utils";

interface CategoryOption {
  id: string;
  name: string;
}

interface SellerProductFormProps {
  mode: "create" | "edit";
  productId?: string;
}

export function SellerProductForm({ mode, productId }: SellerProductFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(mode === "edit");
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    discountPrice: "",
    stock: "",
    categoryId: "",
    skinTypes: [] as string[],
    skinConcerns: [] as string[],
    ingredients: "",
    usageInstructions: "",
    status: "ACTIVE",
    images: [] as string[],
  });

  const loadInitial = useCallback(async () => {
    try {
      const requests: [Promise<Response>, Promise<Response>?] = [
        fetch("/api/categories", { cache: "no-store" }),
      ];
      if (mode === "edit" && productId) {
        requests.push(
          fetch(`/api/products/${encodeURIComponent(productId)}`, {
            cache: "no-store",
          }),
        );
      }

      const [catRes, prodRes] = await Promise.all(requests);
      setLoadError("");
      if (catRes.ok) {
        const cats = await catRes.json();
        const catList: CategoryOption[] = Array.isArray(cats) ? cats : [];
        setCategories(catList);
        if (mode === "create" && catList.length > 0) {
          setForm((prev) =>
            prev.categoryId ? prev : { ...prev, categoryId: catList[0].id },
          );
        }
      }

      if (mode === "edit" && prodRes) {
        const prod = await prodRes.json().catch(() => null);
        if (!prodRes.ok || !prod) {
          throw new Error(prod?.error || "Could not load product details.");
        }
        setForm({
          title: prod.title || "",
          description: prod.description || "",
          price: prod.price !== undefined && prod.price !== null ? String(prod.price) : "",
          discountPrice:
            prod.discountPrice !== undefined && prod.discountPrice !== null
              ? String(prod.discountPrice)
              : "",
          stock:
            prod.stock !== undefined && prod.stock !== null
              ? String(prod.stock)
              : "0",
          categoryId: prod.categoryId || "",
          skinTypes: parseSkinTypeList(prod.skinType),
          skinConcerns: parseSkinConcerns(prod.skinConcerns),
          ingredients: prod.ingredients || "",
          usageInstructions: prod.usageInstructions || "",
          status: prod.status || "ACTIVE",
          images: Array.isArray(prod.images)
            ? prod.images.map((img: { url: string }) => img.url)
            : [],
        });
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load form data.",
      );
    } finally {
      setLoading(false);
    }
  }, [mode, productId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const toggleSkinType = (id: string) => {
    setForm((prev) => {
      if (id === "all") {
        return {
          ...prev,
          skinTypes: prev.skinTypes.includes("all") ? [] : ["all"],
        };
      }
      const withoutAll = prev.skinTypes.filter((t) => t !== "all");
      const next = withoutAll.includes(id)
        ? withoutAll.filter((t) => t !== id)
        : [...withoutAll, id];
      return { ...prev, skinTypes: next };
    });
  };

  const toggleConcern = (id: string) => {
    setForm((prev) => ({
      ...prev,
      skinConcerns: prev.skinConcerns.includes(id)
        ? prev.skinConcerns.filter((c) => c !== id)
        : [...prev.skinConcerns, id],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.title.trim() || !form.description.trim()) {
      setError("Product title and description are required.");
      return;
    }

    const parsedPrice = parsePrice(form.price);
    if (parsedPrice === null) {
      setError("Enter a valid positive price in NPR.");
      return;
    }

    if (form.discountPrice.trim() !== "") {
      const parsedDiscount = parsePrice(form.discountPrice);
      if (parsedDiscount === null || parsedDiscount >= parsedPrice) {
        setError("Discount price must be a positive number lower than regular price.");
        return;
      }
    }

    if (parseStockQuantity(form.stock) === null) {
      setError("Stock quantity must be a whole number of 0 or more.");
      return;
    }

    if (form.images.length === 0) {
      setError("Please upload at least one product image.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        price: form.price,
        discountPrice: form.discountPrice.trim() || null,
        stock: form.stock,
        categoryId: form.categoryId || null,
        skinType: form.skinTypes.join(", ") || null,
        skinConcerns: serializeSkinConcerns(form.skinConcerns) || null,
        ingredients: form.ingredients.trim() || null,
        usageInstructions: form.usageInstructions.trim() || null,
        status: form.status,
        images: form.images,
      };

      const url =
        mode === "create"
          ? "/api/products"
          : `/api/products/${encodeURIComponent(productId ?? "")}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not save product.");
      }

      toast({
        tone: "success",
        title: mode === "create" ? "Product created" : "Product updated",
        description: form.title.trim(),
      });
      router.push("/seller/products");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save product.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Button variant="outline" size="sm" href="/seller/products">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Products
        </Button>
        <ErrorState
          title="Could not load product"
          message={loadError}
          onRetry={() => {
            if (mode === "edit") setLoading(true);
            setLoadError("");
            void loadInitial();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div>
        <Breadcrumb
          items={[
            { label: "Dashboard", href: "/seller/dashboard" },
            { label: "Products", href: "/seller/products" },
            { label: mode === "create" ? "New Product" : "Edit Product" },
          ]}
          className="mb-3"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {mode === "create" ? "Add New Formulation" : "Edit Formulation"}
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Provide accurate pricing, stock, ingredients, and canonical skin
              compatibility tags.
            </p>
          </div>
          <Button variant="outline" size="sm" href="/seller/products">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Catalog
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Images */}
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-primary">
                <Leaf className="size-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Product Imagery</CardTitle>
                <p className="text-xs text-text-secondary mt-0.5">
                  Upload up to 5 photos. Reorder images using drag-and-drop or
                  the arrow controls; the first image is the catalog cover.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <ImageUpload
              value={form.images}
              onChange={(urls) => setForm((f) => ({ ...f, images: urls }))}
              maxFiles={5}
            />
          </CardContent>
        </Card>

        {/* Core Details */}
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-primary">
                <Package className="size-4" aria-hidden="true" />
              </span>
              <CardTitle>Catalog &amp; Inventory Details</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Field label="Product Title" required>
                  {({ id }) => (
                    <Input
                      id={id}
                      required
                      maxLength={160}
                      placeholder="e.g. Himalayan Centella Barrier Serum"
                      value={form.title}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, title: e.target.value }))
                      }
                    />
                  )}
                </Field>
              </div>

              <Field label="Category">
                {({ id }) => (
                  <Select
                    id={id}
                    value={form.categoryId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, categoryId: e.target.value }))
                    }
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <Field label="Listing Status">
                {({ id }) => (
                  <Select
                    id={id}
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value }))
                    }
                  >
                    <option value="ACTIVE">Active (Published when verified)</option>
                    <option value="DRAFT">Draft (Hidden from buyers)</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </Select>
                )}
              </Field>

              <Field label="Price (NPR)" required>
                {({ id }) => (
                  <Input
                    id={id}
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 1450"
                    value={form.price}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, price: e.target.value }))
                    }
                  />
                )}
              </Field>

              <Field
                label="Discount Price (NPR)"
                hint="Optional sale price; must be lower than regular price."
              >
                {({ id, describedBy }) => (
                  <Input
                    id={id}
                    aria-describedby={describedBy}
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Optional"
                    value={form.discountPrice}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, discountPrice: e.target.value }))
                    }
                  />
                )}
              </Field>

              <Field
                label="Available Stock Quantity"
                required
                hint="Buyers cannot purchase more than this real inventory count."
              >
                {({ id, describedBy }) => (
                  <Input
                    id={id}
                    aria-describedby={describedBy}
                    type="number"
                    min={0}
                    step={1}
                    required
                    placeholder="e.g. 25"
                    value={form.stock}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, stock: e.target.value }))
                    }
                  />
                )}
              </Field>

              <div className="md:col-span-2">
                <Field label="Full Product Description" required>
                  {({ id }) => (
                    <Textarea
                      id={id}
                      rows={4}
                      required
                      maxLength={5000}
                      placeholder="Describe texture, formulation benefits, scent-free notes, and skin suitability..."
                      value={form.description}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, description: e.target.value }))
                      }
                    />
                  )}
                </Field>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Skincare Formulation Specifics */}
        <Card>
          <CardHeader className="border-b border-border-light pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-primary">
                <FlaskConical className="size-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Formulation &amp; Skin Suitability</CardTitle>
                <p className="text-xs text-text-secondary mt-0.5">
                  Canonical tags power search filters, Routine Builder conflict
                  checks, and buyer skin-type matches.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-5">
            <div>
              <span className="block text-xs font-semibold text-foreground">
                Suitable Skin Types
              </span>
              <div
                role="group"
                aria-label="Suitable skin types"
                className="mt-2.5 flex flex-wrap gap-2"
              >
                <button
                  type="button"
                  aria-pressed={form.skinTypes.includes("all")}
                  onClick={() => toggleSkinType("all")}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    form.skinTypes.includes("all")
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-text-secondary hover:border-border-strong",
                  )}
                >
                  {form.skinTypes.includes("all") && (
                    <Check className="size-3" aria-hidden="true" />
                  )}
                  All Skin Types
                </button>
                {CANONICAL_SKIN_TYPES.map((type) => {
                  const active = form.skinTypes.includes(type.id);
                  return (
                    <button
                      key={type.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSkinType(type.id)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-text-secondary hover:border-border-strong",
                      )}
                    >
                      {active && <Check className="size-3" aria-hidden="true" />}
                      {type.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-foreground">
                Target Skin Concerns
              </span>
              <div
                role="group"
                aria-label="Target skin concerns"
                className="mt-2.5 flex flex-wrap gap-2"
              >
                {CANONICAL_SKIN_CONCERNS.map((concern) => {
                  const active = form.skinConcerns.includes(concern.id);
                  return (
                    <button
                      key={concern.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleConcern(concern.id)}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-text-secondary hover:border-border-strong",
                      )}
                    >
                      {active && <Check className="size-3" aria-hidden="true" />}
                      {concern.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field
              label="Full INCI / Key Ingredients"
              hint="Comma-separated list enables ingredient discovery and routine conflict warnings."
            >
              {({ id, describedBy }) => (
                <Textarea
                  id={id}
                  aria-describedby={describedBy}
                  rows={3}
                  maxLength={5000}
                  placeholder="Aqua, Glycerin, Niacinamide (5%), Centella Asiatica Extract, Panthenol..."
                  value={form.ingredients}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, ingredients: e.target.value }))
                  }
                />
              )}
            </Field>

            <Field label="Directions & Usage Instructions">
              {({ id }) => (
                <Textarea
                  id={id}
                  rows={2}
                  maxLength={5000}
                  placeholder="Apply 2–3 drops onto damp skin morning and evening before moisturizer and SPF."
                  value={form.usageInstructions}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      usageInstructions: e.target.value,
                    }))
                  }
                />
              )}
            </Field>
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

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="outline" href="/seller/products">
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saving
              ? mode === "create"
                ? "Creating Product…"
                : "Saving Changes…"
              : mode === "create"
                ? "Save Product"
                : "Update Product"}
          </Button>
        </div>
      </form>
    </div>
  );
}
