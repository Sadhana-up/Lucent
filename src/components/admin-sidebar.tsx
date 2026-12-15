"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { AppShell } from "@/components/app-shell";
import { cn } from "@/lib/utils";

export const ADMIN_TABS = [
  { label: "Overview", tabId: "overview", href: "/admin", icon: LayoutDashboard },
  { label: "Orders", tabId: "orders", href: "/admin?tab=orders", icon: ShoppingBag },
  { label: "Sellers", tabId: "sellers", href: "/admin?tab=sellers", icon: Store },
  { label: "Products", tabId: "products", href: "/admin?tab=products", icon: Package },
  { label: "Reviews", tabId: "reviews", href: "/admin?tab=reviews", icon: MessageSquareText },
  { label: "Users", tabId: "users", href: "/admin?tab=users", icon: Users },
  { label: "Categories", tabId: "categories", href: "/admin?tab=categories", icon: Tag },
  { label: "Audit Log", tabId: "audit", href: "/admin?tab=audit", icon: ShieldCheck },
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const currentTab = searchParams.get("tab") || "overview";

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <AppShell
      workspaceLabel="Admin Console"
      sidebar={({ closeDrawer }) => (
        <div className="flex h-full flex-col">
          <div className="border-b border-border p-5">
            <Link href="/" onClick={closeDrawer} className="hidden lg:flex items-center gap-3">
              <Image
                src="/logo.jpeg"
                alt="Lucent"
                width={36}
                height={36}
                className="size-9 rounded-xl border border-border object-cover"
              />
              <div>
                <span className="block font-serif text-lg font-bold leading-none text-primary-deep">
                  Lucent
                </span>
                <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider text-primary">
                  Admin Console
                </span>
              </div>
            </Link>
          </div>

          <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto p-3.5">
            <div className="space-y-1">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Operations
              </p>
              {ADMIN_TABS.map((item) => {
                const isActive = pathname === "/admin" && currentTab === item.tabId;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.tabId}
                    href={item.href}
                    onClick={closeDrawer}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "text-text-secondary hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn("size-4", isActive ? "text-primary-foreground" : "text-muted-foreground")}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1 border-t border-border-light pt-3.5">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Storefront
              </p>
              <Link
                href="/"
                onClick={closeDrawer}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-muted hover:text-foreground transition-colors"
              >
                <Home className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Home</span>
              </Link>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-muted hover:text-foreground transition-colors"
              >
                <ShoppingBag className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Shop Formulations</span>
              </Link>
              <Link
                href="/shops"
                onClick={closeDrawer}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-muted hover:text-foreground transition-colors"
              >
                <Store className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Apothecaries</span>
              </Link>
              <Link
                href="/chat"
                onClick={closeDrawer}
                className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-muted hover:text-foreground transition-colors"
              >
                <ConsultIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>AI Consult</span>
              </Link>
            </div>
          </nav>

          <div className="border-t border-border p-3.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-semibold text-status-danger-fg hover:bg-status-danger-bg transition-colors cursor-pointer"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    >
      {children}
    </AppShell>
  );
}
