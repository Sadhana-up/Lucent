import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { ErrorShell } from "@/components/error-shell";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <StoreNavbar />
      <ErrorShell
        code="404"
        title="Page not found"
        description="The page you're looking for doesn't exist or may have moved."
        primaryHref="/"
        primaryLabel="Go Home"
        secondaryHref="/shop"
        secondaryLabel="Browse Formulations"
      />
      <StoreFooter />
    </div>
  );
}
