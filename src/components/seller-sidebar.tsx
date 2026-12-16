"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  ExternalLink,
  Home,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingBag,
  Store,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { AppShell } from "@/components/app-shell";
import { cn } from "@/lib/utils";

interface SellerShellProps {
  storeName?: string;
  isVerified?: boolean;
  storeSlug?: string;
  unreadCount?: number;
  children: React.ReactNode;
}

export function SellerShell({
  storeName,
  isVerified,
  storeSlug,
  unreadCount = 0,
  children,
}: SellerShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  const navItems = [
    { label: "Dashboard", href: "/seller/dashboard", icon: LayoutDashboard, exact: true },
    { label: "Products", href: "/seller/products", icon: Package, exact: false },
    { label: "Orders", href: "/seller/orders", icon: ShoppingBag, exact: false },
    { label: "Notifications", href: "/shop/notifications", icon: Bell, badge: unreadCount, exact: true },
    { label: "Store Settings", href: "/seller/profile", icon: Store, exact: true },
  ];

  const marketplaceLinks = [
    { label: "Marketplace Home", href: "/", icon: Home },
    { label: "Shop Formulations", href: "/shop", icon: ShoppingBag },
    { label: "Apothecaries", href: "/shops", icon: Store },
    { label: "AI Consult", href: "/chat", icon: ConsultIcon },
  ];

  return (
    <AppShell
      workspaceLabel="Seller Hub"
      sidebar={({ closeDrawer }) => (
        <div className="flex h-full flex-col">
          {/* Brand Header */}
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
                  Seller Hub
                </span>
              </div>
            </Link>

            {storeName ? (
              <div className="lg:mt-4 rounded-xl border border-border bg-background p-3">
                <Link
                  href="/seller/profile"
                  onClick={closeDrawer}
                  className="flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                      {storeName}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-[11px] font-semibold",
                        isVerified ? "text-primary" : "text-status-warning-fg",
                      )}
                    >
                      {isVerified ? "Verified Apothecary" : "Pending Verification"}
                    </p>
                  </div>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors"
                    aria-hidden="true"
                  />
                </Link>
                {storeSlug && isVerified && (
                  <Link
                    href={`/shops/${storeSlug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 flex items-center gap-1.5 border-t border-border-light pt-2 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>View Live Storefront</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </Link>
                )}
              </div>
            ) : (
              <Link
                href="/seller/profile"
                onClick={closeDrawer}
                className="lg:mt-4 flex items-center justify-between rounded-xl border border-status-warning-fg/25 bg-status-warning-bg p-3 hover:brightness-97 transition"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-status-warning-fg">
                    Store Setup Needed
                  </p>
                  <p className="text-[11px] font-medium text-status-warning-fg/90">
                    Configure your apothecary profile
                  </p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-status-warning-fg" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/* Nav Links */}
          <nav aria-label="Seller navigation" className="flex-1 space-y-5 overflow-y-auto p-3.5">
            <div className="space-y-1">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Seller Tools
              </p>
              {navItems.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeDrawer}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "text-text-secondary hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={cn("size-4", active ? "text-primary-foreground" : "text-muted-foreground")}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                          active
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-status-danger-bg text-status-danger-fg",
                        )}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1 border-t border-border-light pt-3.5">
              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Buyer Storefront
              </p>
              {marketplaceLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeDrawer}
                    className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium text-text-secondary hover:bg-muted hover:text-foreground transition-colors"
                  >
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Footer */}
          <div className="space-y-1.5 border-t border-border p-3.5">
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
