import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { Store } from "lucide-react";

export default function ShopNotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <EmptyState
          icon={Store}
          title="Apothecary not found"
          description="This studio may have changed its address or is awaiting verification."
          className="w-full"
          action={
            <Button href="/shops" variant="default">
              Back to All Apothecaries
            </Button>
          }
        />
      </main>
      <StoreFooter />
    </div>
  );
}
