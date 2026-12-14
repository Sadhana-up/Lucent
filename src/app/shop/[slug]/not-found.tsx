import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { FlaskConical } from "lucide-react";

export default function ProductNotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <EmptyState
          icon={FlaskConical}
          title="Formulation unavailable"
          description="This product may have been archived, removed, or belongs to a studio awaiting verification."
          className="w-full"
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button href="/shop" variant="default">
                Browse Catalog
              </Button>
              <Button href="/shops" variant="outline">
                Explore Apothecaries
              </Button>
            </div>
          }
        />
      </main>
      <StoreFooter />
    </div>
  );
}
