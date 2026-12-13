"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  ShieldCheck,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CANONICAL_SKIN_CONCERNS,
  CANONICAL_SKIN_TYPES,
  serializeSkinConcerns,
} from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

const SKIN_TYPE_CHOICES = [
  ...CANONICAL_SKIN_TYPES.map((t) => ({
    id: t.id,
    label: t.label,
    desc: t.description ?? "",
  })),
  {
    id: "unknown",
    label: "I'm not sure yet",
    desc: "Skip selecting a fixed type for now — you can update it anytime in Account Settings.",
  },
];

export function OnboardingClient() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggleConcern = (concernId: string) => {
    setSelectedConcerns((prev) =>
      prev.includes(concernId)
        ? prev.filter((c) => c !== concernId)
        : [...prev, concernId],
    );
  };

  const handleFinish = async (skip = false) => {
    if (saving) return;
    setError("");
    if (!skip && !selectedType) {
      setError("Please select your skin type before continuing.");
      setStep(1);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          skip
            ? { onboardingSkipped: true }
            : {
                skinType: selectedType === "unknown" ? "" : selectedType,
                skinConcerns: serializeSkinConcerns(selectedConcerns),
                onboardingCompleted: true,
                onboardingSkipped: false,
              },
        ),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        router.push("/sign-in?callbackUrl=/onboarding");
        return;
      }
      if (!res.ok) {
        throw new Error(
          data?.error || "Could not save your preferences. Please try again.",
        );
      }
      router.push(skip ? "/shop" : "/shop/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your preferences. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background px-4 py-6 text-foreground sm:px-8 sm:py-8">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <Image
            src="/logo.jpeg"
            alt="Lucent"
            width={34}
            height={34}
            className="size-8.5 rounded-lg border border-border object-cover"
          />
          <span className="font-editorial text-2xl font-semibold text-primary-deep">
            Lucent
          </span>
        </Link>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() => void handleFinish(true)}
        >
          Skip for now
        </Button>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl py-10 sm:py-12"
      >
        {/* Step Progress Indicator */}
        <div
          aria-label="Onboarding progress"
          className="mb-8 flex items-center justify-center gap-2"
        >
          <span
            className={cn(
              "h-1.5 w-16 rounded-full transition-colors",
              step >= 1 ? "bg-primary" : "bg-border",
            )}
          />
          <span
            className={cn(
              "h-1.5 w-16 rounded-full transition-colors",
              step >= 2 ? "bg-primary" : "bg-border",
            )}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-status-danger-fg/25 bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger-fg"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <section className="space-y-6 animate-fade-in">
            <div className="text-center space-y-2">
              <Badge variant="secondary">Step 1 of 2</Badge>
              <h1 className="font-editorial text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                What best describes your skin?
              </h1>
              <p className="mx-auto max-w-md text-sm text-text-secondary leading-relaxed">
                Your selection tunes product sorting, ingredient highlights, and
                AI Consult recommendations.
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label="Skin type"
              className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2"
            >
              {SKIN_TYPE_CHOICES.map((type) => {
                const isSelected = selectedType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedType(type.id)}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border bg-card hover:border-border-strong",
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-base font-semibold text-foreground">
                        {type.label}
                      </span>
                      {isSelected && (
                        <span className="flex size-5 items-center justify-center rounded-full bg-primary text-white">
                          <Check className="size-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      {type.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-4">
              <Button
                type="button"
                disabled={!selectedType}
                onClick={() => setStep(2)}
              >
                Continue
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-6 animate-fade-in">
            <div className="text-center space-y-2">
              <Badge variant="secondary">Step 2 of 2</Badge>
              <h1 className="font-editorial text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                What are your main skin concerns?
              </h1>
              <p className="mx-auto max-w-md text-sm text-text-secondary leading-relaxed">
                Select any concerns you want prioritized. You can update these
                anytime from your account settings.
              </p>
            </div>

            <div
              role="group"
              aria-label="Skin concerns"
              className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2"
            >
              {CANONICAL_SKIN_CONCERNS.map((concern) => {
                const isSelected = selectedConcerns.includes(concern.id);
                return (
                  <button
                    key={concern.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleConcern(concern.id)}
                    className={cn(
                      "flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border bg-card hover:border-border-strong",
                    )}
                  >
                    <span className="text-sm font-medium text-foreground">
                      {concern.label}
                    </span>
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        isSelected
                          ? "border-primary bg-primary text-white"
                          : "border-border-strong bg-transparent",
                      )}
                    >
                      {isSelected && (
                        <Check className="size-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(1)}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </Button>

              <Button
                type="button"
                loading={saving}
                onClick={() => void handleFinish(false)}
              >
                {saving ? "Saving your profile…" : "Complete Setup"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto w-full max-w-3xl border-t border-border pt-5 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
            Verified apothecaries
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Heart className="size-3.5 text-primary" aria-hidden="true" />
            Full ingredient transparency
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ConsultIcon className="size-3.5 text-accent" aria-hidden="true" />
            AI Consult & Routine Builder
          </span>
        </div>
      </footer>
    </div>
  );
}
