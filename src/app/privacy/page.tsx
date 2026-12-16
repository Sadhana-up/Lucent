import type { Metadata } from "next";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Breadcrumb } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Lucent collects, stores, and protects your skin profile, photos, and order data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Privacy Policy" }]} />
        <h1 className="mt-4 font-serif text-3xl font-bold text-foreground sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          How Lucent handles your account, skin profile, AI consultation photos, and delivery details.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6 text-sm text-text-secondary leading-relaxed sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Information You Provide</h2>
            <p>
              When you register or check out on Lucent, we store your name, email, delivery phone
              number, saved addresses, and optional OpenStreetMap delivery coordinates strictly to
              process and deliver your orders.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Skin Profile &amp; AI Consultations</h2>
            <p>
              Your selected skin type, skin concerns, daily routine steps, and AI consultation
              messages are used to personalize product discovery and conflict checks. AI consultation
              guidance is informational only and does not replace a licensed dermatologist.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Seller Data Boundaries</h2>
            <p>
              Apothecary sellers only receive the customer name, delivery address, contact phone, and
              order items belonging to their own store needed to dispatch your shipment. Sellers never
              receive your email address or unrelated store items.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Account Deletion</h2>
            <p>
              You can permanently delete your account from Account Settings at any time. Deleting
              your account revokes all active sessions, removes saved addresses and skin profiles, and
              anonymizes personal details while retaining order records required for financial audit.
            </p>
          </section>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
