import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, FlaskConical, ShieldCheck, Truck } from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { ThemeToggle } from "@/components/theme-provider";

export function StoreFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-footer-border bg-footer text-footer-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {/* Top Editorial Band */}
        <div className="grid grid-cols-1 gap-8 border-b border-footer-border pb-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Image
                src="/logo.jpeg"
                alt="Lucent"
                width={42}
                height={42}
                className="size-10.5 rounded-xl border border-white/15 object-cover"
              />
              <div>
                <span className="block font-serif text-2xl font-bold leading-none text-footer-foreground">
                  Lucent
                </span>
                <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.2em] text-footer-muted">
                  Botanical Dermatology Marketplace
                </span>
              </div>
            </Link>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-footer-muted">
              Ingredient-first skincare discovery, active conflict checking, and admin-verified
              botanical apothecaries across Nepal with transparent Cash on Delivery.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-footer-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-emerald-400" aria-hidden="true" />
                Verified Studios
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FlaskConical className="size-3.5 text-emerald-400" aria-hidden="true" />
                INCI Transparency
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="size-3.5 text-emerald-400" aria-hidden="true" />
                Nationwide COD
              </span>
            </div>
          </div>

          {/* Concierge Prompt Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-footer-border bg-white/[0.04] p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-violet-300">
                  <ConsultIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-xl font-semibold text-footer-foreground">
                    Unsure which actives layer safely?
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-footer-muted">
                    Ask our AI Skincare Advisor about ingredient conflicts or check your daily AM/PM cadence.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Link
                      href="/chat"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#13251A] transition-colors hover:bg-white/90"
                    >
                      Open AI Consult
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/shop/routine"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-footer-foreground transition-colors hover:bg-white/10"
                    >
                      Routine Builder
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Grid */}
        <div className="grid grid-cols-2 gap-8 py-10 sm:grid-cols-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-footer-foreground">
              Marketplace
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link href="/shop" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Shop Formulations
                </Link>
              </li>
              <li>
                <Link href="/shops" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Verified Apothecaries
                </Link>
              </li>
              <li>
                <Link href="/shop?sort=rating" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Top Rated Formulas
                </Link>
              </li>
              <li>
                <Link href="/shop?sort=newest" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  New Arrivals
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-footer-foreground">
              Tools &amp; Care
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link href="/download" className="text-sm font-medium text-footer-foreground transition-colors hover:text-white">
                  Get Android App (APK)
                </Link>
              </li>
              <li>
                <Link href="/chat" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  AI Skincare Consult
                </Link>
              </li>
              <li>
                <Link href="/shop/routine" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  AM/PM Routine Builder
                </Link>
              </li>
              <li>
                <Link href="/onboarding" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Skin Profile Quiz
                </Link>
              </li>
              <li>
                <Link href="/shop/dashboard" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Member Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-footer-foreground">
              Orders &amp; Sellers
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link href="/shop/orders" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Orders &amp; Tracking
                </Link>
              </li>
              <li>
                <Link href="/returns" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Returns &amp; Refunds
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link href="/seller/profile" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Sell on Lucent
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-footer-foreground">
              Policies
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link href="/privacy" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-sm text-footer-muted transition-colors hover:text-footer-foreground">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Theme Row */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-footer-border pt-6 text-xs text-footer-muted sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
            <p>&copy; {year} Lucent Botanical Dermatology. All rights reserved.</p>
            <p className="hidden sm:inline opacity-40" aria-hidden="true">
              ·
            </p>
            <p>Cash on Delivery across Nepal</p>
          </div>
          <ThemeToggle
            showLabel
            className="border-footer-border bg-white/[0.06] text-footer-foreground hover:border-white/30 hover:bg-white/[0.12] min-h-9"
          />
        </div>
      </div>
    </footer>
  );
}
