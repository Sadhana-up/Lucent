import type { Metadata } from "next";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Breadcrumb } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Marketplace terms governing orders, verified sellers, and AI skincare guidance on Lucent.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Terms of Service" }]} />
        <h1 className="mt-4 font-serif text-3xl font-bold text-foreground sm:text-4xl">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Marketplace guidelines for buyers and verified botanical apothecaries on Lucent.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6 text-sm text-text-secondary leading-relaxed sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Marketplace &amp; Verified Sellers</h2>
            <p>
              Products on Lucent are listed by independent botanical apothecaries that pass admin
              verification before their catalog becomes publicly purchasable. Pricing, stock, and
              product descriptions are maintained by each verified seller.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Cash on Delivery Orders</h2>
            <p>
              Orders placed at launch use Cash on Delivery (COD) in NPR. Standard delivery is included
              with your order total shown at checkout. Orders may be cancelled before any shipment is
              dispatched by the seller.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. AI Guidance Disclaimer</h2>
            <p>
              AI Consult and the Routine Builder highlight active ingredients and common pairing
              conflicts for educational reference. They do not provide medical diagnoses or
              prescriptions. Always patch-test new formulations and consult a clinician for medical
              skin conditions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Verified Reviews</h2>
            <p>
              Only customers who have completed a verified purchase may submit or update reviews for
              that formulation.
            </p>
          </section>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
