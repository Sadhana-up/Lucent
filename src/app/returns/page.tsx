import type { Metadata } from "next";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Breadcrumb } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Returns & Refunds Policy",
  description: "How cancellations, returns, and COD refunds work for Lucent orders.",
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Returns & Refunds" }]} />
        <h1 className="mt-4 font-serif text-3xl font-bold text-foreground sm:text-4xl">
          Returns &amp; Refunds
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Clear rules for cancelling before dispatch, requesting a return, and tracking refunds.
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6 text-sm text-text-secondary leading-relaxed sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">Before Dispatch (Cancellation)</h2>
            <p>
              You can cancel an order directly from its Order Detail page while all shipments remain
              in Pending, Confirmed, or Preparing status. Stock is released immediately.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">Delivered Orders (Returns)</h2>
            <p>
              Once your order is marked Delivered, open the Order Detail page to submit a return
              request with a clear reason (damaged packaging, incorrect item, or seal defect).
              Single-seller returns are reviewed directly by the apothecary; multi-seller orders are
              coordinated by Lucent support.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">Paid Orders &amp; Refunds</h2>
            <p>
              For orders where payment has been collected, approved returns transition to refund
              processing and display the confirmed refund amount and timestamp on your order record.
            </p>
          </section>

          <div className="pt-2">
            <Button href="/shop/orders" variant="outline" size="sm">
              Go to Orders &amp; Tracking
            </Button>
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
