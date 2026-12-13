"use client";

import { useEffect } from "react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ErrorShell } from "@/components/error-shell";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application route error", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <ErrorShell
        title="Something went wrong"
        description="We couldn't load this page cleanly. Try reloading, or return to the shop."
        onRetry={reset}
        secondaryHref="/shop"
        secondaryLabel="Back to Shop"
      />
      <StoreFooter />
    </div>
  );
}
