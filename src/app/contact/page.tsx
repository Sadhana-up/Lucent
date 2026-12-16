import type { Metadata } from "next";
import { Mail, MapPin, Package } from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Breadcrumb } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Contact & Support",
  description: "Get help with orders, seller verification, or skincare guidance on Lucent.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
        <h1 className="mt-4 font-serif text-3xl font-bold text-foreground sm:text-4xl">
          Contact &amp; Support
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Need help with a shipment, return, or apothecary verification? Reach the right path below.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
            <Package className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">Order Help</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Track shipments, cancel before dispatch, or request returns directly from your order.
            </p>
            <Button href="/shop/orders" variant="outline" size="sm" className="w-full">
              View Orders
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
            <Mail className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">Support Email</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              For billing disputes, multi-seller returns, or privacy requests.
            </p>
            <a
              href="mailto:support@lucent.app"
              className="inline-flex min-h-9 items-center text-xs font-semibold text-primary hover:underline"
            >
              support@lucent.app
            </a>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2">
            <MapPin className="size-5 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-foreground">Apothecary Onboarding</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Apply for verified botanical seller status from your Store Settings page.
            </p>
            <Button href="/seller/profile" variant="outline" size="sm" className="w-full">
              Seller Application
            </Button>
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
