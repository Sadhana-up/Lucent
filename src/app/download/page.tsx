import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Breadcrumb } from "@/components/ui/states";
import { ConsultIcon } from "@/components/icons/consult-icon";

const APK_URL = process.env.MOBILE_APK_URL?.trim() || "/downloads/lucent-android.apk";
const IS_LOCAL_TEST_BUILD = APK_URL !== "/downloads/lucent-android.apk";
const APK_VERSION = "1.0.0";

export const metadata: Metadata = {
  title: "Download the Lucent Android App",
  description:
    "Install the official Lucent Android app directly. Shop verified Nepal apothecaries, build AM/PM routines, consult the AI skincare advisor, and track Cash on Delivery orders.",
  alternates: { canonical: "/download" },
  openGraph: {
    type: "website",
    title: "Download the Lucent Android App",
    description:
      "The full Lucent skincare marketplace in your pocket. Direct Android APK download from lucentnepal.com.",
    url: "/download",
  },
  twitter: {
    card: "summary_large_image",
    title: "Download the Lucent Android App",
    description:
      "The full Lucent skincare marketplace in your pocket. Direct Android APK download from lucentnepal.com.",
  },
};

const FEATURES = [
  {
    icon: ShoppingBag,
    title: "Shop verified formulations",
    text: "Browse transparent INCI lists from admin-verified Nepali apothecaries with Cash on Delivery.",
  },
  {
    icon: ConsultIcon,
    title: "AI skincare advisor",
    text: "Ask about actives, layering conflicts, or build a routine for your skin type and concerns.",
  },
  {
    icon: Heart,
    title: "Wishlist & saved addresses",
    text: "Keep your favourites, delivery addresses, and routine steps ready for faster checkout.",
  },
  {
    icon: Package,
    title: "Orders, returns & tracking",
    text: "Follow every shipment, request a return, and see refund updates in one place.",
  },
];

const STEPS = [
  {
    title: "Tap Download APK",
    text: "The official Lucent APK downloads directly from lucentnepal.com. Keep the file open in your Downloads notification or Files app.",
  },
  {
    title: "Open the downloaded file",
    text: "When Android asks, allow your browser or Files app to install unknown apps. This is normal for apps installed outside Google Play.",
  },
  {
    title: "Install and open Lucent",
    text: "Tap Install, wait a few seconds, then open Lucent. Sign in or use “Explore the shop” to browse as a guest.",
  },
];

export default function DownloadPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-[radial-gradient(circle_at_top_left,var(--color-primary-soft,transparent)_0%,transparent_46%)]">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-14">
            <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Android App" }]} />

            {IS_LOCAL_TEST_BUILD && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950"
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                <p>
                  <strong className="font-semibold">Local test build:</strong> you are viewing the
                  local development site. The download below is configured to talk to your local
                  Lucent server on the same Wi-Fi network — production visitors get the production
                  APK.
                </p>
              </div>
            )}

            <div className="mt-6 grid items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                  <Smartphone className="size-3.5" aria-hidden="true" />
                  Lucent for Android
                </span>
                <h1 className="mt-5 max-w-xl font-serif text-4xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-5xl">
                  Your skin ritual,{" "}
                  <span className="font-serif italic text-primary">in your pocket.</span>
                </h1>
                <p className="mt-5 max-w-xl text-sm leading-relaxed text-text-secondary sm:text-base">
                  The full Lucent marketplace, routine builder, and AI skincare advisor — built for
                  Android and ready to install directly. No app store account needed.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href={APK_URL}
                    download="lucent-android.apk"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[0_8px_22px_-8px_rgba(39,83,56,0.55)] transition-[background-color,transform,box-shadow] duration-200 hover:bg-primary-hover active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Download className="size-4.5" aria-hidden="true" />
                    Download Android App
                  </a>
                  <a
                    href="#install"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-muted/70"
                  >
                    How to install
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="font-semibold text-text-secondary">Version {APK_VERSION}</span>
                  <span aria-hidden="true">·</span>
                  <span>Android 7.0+</span>
                  <span aria-hidden="true">·</span>
                  <span>~53 MB APK</span>
                  <span aria-hidden="true">·</span>
                  <span>Direct download</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Not on Google Play yet — download the official APK directly from lucentnepal.com.
                </p>
              </div>

              {/* App preview card */}
              <div className="relative mx-auto w-full max-w-[360px]">
                <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-primary/10 blur-2xl" aria-hidden="true" />
                <div className="overflow-hidden rounded-[2.25rem] border border-border bg-card p-3 shadow-[0_24px_60px_-28px_rgba(16,24,18,0.35)]">
                  <div className="rounded-[1.75rem] border border-border-light bg-background p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                          L
                        </span>
                        <div>
                          <p className="font-serif text-lg font-bold leading-none text-foreground">Lucent</p>
                          <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            Botanical Dermatology
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-status-success-bg px-2 py-0.5 text-[10px] font-bold text-status-success-fg">
                        {APK_VERSION}
                      </span>
                    </div>

                    <div className="mt-5 space-y-2.5">
                      <div className="flex items-center gap-3 rounded-2xl border border-border-light bg-card px-3 py-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <ShoppingBag className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground">Shop verified apothecaries</p>
                          <p className="text-[10px] text-muted-foreground">Full INCI lists · COD across Nepal</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 rounded-2xl border border-border-light bg-card px-3 py-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-status-ai-bg text-status-ai-fg">
                          <ConsultIcon className="size-4" />
                        </span>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground">AI skin advisor</p>
                          <p className="text-[10px] text-muted-foreground">Ingredient & routine guidance</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 rounded-2xl border border-border-light bg-card px-3 py-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FDECEC] text-[#B42318]">
                          <Heart className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground">Routine, wishlist & addresses</p>
                          <p className="text-[10px] text-muted-foreground">Faster checkout every time</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 rounded-2xl border border-border-light bg-card px-3 py-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
                          <MapPin className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground">Order tracking & returns</p>
                          <p className="text-[10px] text-muted-foreground">Shipments, refunds and support</p>
                        </div>
                      </div>
                    </div>

                    <a
                      href={APK_URL}
                      download="lucent-android.apk"
                      className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
                    >
                      <Download className="size-4" aria-hidden="true" />
                      Install the Android app
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-b border-border bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Everything on lucentnepal.com
              </p>
              <h2 className="mt-2 font-serif text-2xl font-bold text-foreground sm:text-3xl">
                Built for how you shop skincare
              </h2>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(16,24,18,0.03)]"
                >
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <feature.icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-foreground">{feature.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Installation steps + safety */}
        <section id="install" className="scroll-mt-24 py-12 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Installation
              </p>
              <h2 className="mt-2 font-serif text-2xl font-bold text-foreground sm:text-3xl">
                Install in under a minute
              </h2>
              <p className="mt-2 text-sm text-text-secondary">
                Because Lucent isn&apos;t on Google Play yet, Android will ask you to confirm
                installing from this source once. It only takes a tap.
              </p>

              <ol className="mt-7 space-y-3">
                {STEPS.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{step.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-text-secondary">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
                <span className="flex size-9 items-center justify-center rounded-xl bg-card text-primary shadow-xs">
                  <ShieldCheck className="size-4.5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-serif text-xl font-bold text-foreground">
                  Official Lucent APK
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  {IS_LOCAL_TEST_BUILD
                    ? "This local test APK connects to your development server on the same Wi-Fi network. Keep your phone connected to the same Wi-Fi as this computer while testing."
                    : "This build is served directly from lucentnepal.com and connects to the same Lucent accounts, products, orders and wallet-free COD checkout as the website."}
                </p>
                <ul className="mt-4 space-y-2 text-xs text-text-secondary">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    Version {APK_VERSION} · Android 7.0+
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    Sign in with the same account as the website
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    {IS_LOCAL_TEST_BUILD
                      ? "Local HTTP test connection (for testing only)"
                      : "Secure HTTPS connection to lucentnepal.com"}
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
                  <Smartphone className="size-4.5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-serif text-xl font-bold text-foreground">
                  On iPhone or iPad?
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  No iOS download is needed — Lucent works in Safari with the full shop, AI consult,
                  routine builder and order tracking.
                </p>
                <Link
                  href="/"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  Continue on the website
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              <p className="flex items-start gap-2 rounded-2xl border border-border-light bg-muted/40 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                Having trouble installing? Make sure your browser is allowed to install unknown apps
                in Android Settings → Apps → Special access → Install unknown apps.
              </p>
            </aside>
          </div>
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}
