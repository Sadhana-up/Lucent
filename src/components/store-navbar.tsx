"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  Download,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { ThemeToggle } from "@/components/theme-provider";
import { EXPO_EASE, ScrollProgressLine } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

interface StoreNavbarProps {
  className?: string;
  transparentOnTop?: boolean;
}

const NAV_LINKS = [
  { label: "Shop", href: "/shop", exact: true },
  { label: "Apothecaries", href: "/shops" },
  { label: "AI Consult", href: "/chat", isAi: true },
  { label: "Routine Builder", href: "/shop/routine" },
];

export function StoreNavbar({ className = "", transparentOnTop = false }: StoreNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const { data: session, isPending } = authClient.useSession();

  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const visibleUnreadCount = session?.user ? unreadCount : 0;

  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 14);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (isPending) return;

    const fetchCartCount = async () => {
      if (!session?.user) {
        setCartCount(0);
        return;
      }
      try {
        const res = await fetch("/api/cart", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const count = (data.items ?? []).reduce(
            (acc: number, item: { quantity?: number }) => acc + (item.quantity || 1),
            0,
          );
          setCartCount(count);
        } else {
          setCartCount(0);
        }
      } catch {
        setCartCount(0);
      }
    };

    void fetchCartCount();

    const handleStorage = () => void fetchCartCount();
    window.addEventListener("storage", handleStorage);
    window.addEventListener("cart-updated", handleStorage);
    window.addEventListener("focus", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("cart-updated", handleStorage);
      window.removeEventListener("focus", handleStorage);
    };
  }, [session?.user, isPending]);

  useEffect(() => {
    if (isPending || !session?.user) return;

    let active = true;
    const loadUnread = async () => {
      try {
        const res = await fetch("/api/notifications?limit=1", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active) setUnreadCount(data.unread ?? 0);
      } catch {
        // Badge failure must never disrupt navigation.
      }
    };

    void loadUnread();
    const interval = setInterval(loadUnread, 60_000);
    const handleUpdate = () => void loadUnread();

    window.addEventListener("notifications-updated", handleUpdate);
    window.addEventListener("focus", handleUpdate);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("notifications-updated", handleUpdate);
      window.removeEventListener("focus", handleUpdate);
    };
  }, [session?.user, isPending, pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          mobileToggleRef.current?.focus();
        }
        setDropdownOpen(false);
        setSearchOpen(false);
      }
    };
    if (dropdownOpen || mobileMenuOpen || searchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen, mobileMenuOpen, searchOpen]);

  useEffect(() => {
    if (mobileMenuOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => {
        mobileDrawerRef.current?.querySelector<HTMLElement>("a, button, input")?.focus();
      });
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  const closeMenus = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);
  };

  const handleSignOut = async () => {
    closeMenus();
    setCartCount(0);
    try {
      await authClient.signOut();
    } catch (err) {
      console.error("Sign out error:", err);
    }
    router.push("/sign-in");
    router.refresh();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    closeMenus();
    router.push(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : "/shop");
  };

  const userRole = (session?.user as { role?: string } | undefined)?.role;
  const isSeller = userRole === "seller";
  const isAdmin = userRole === "admin";

  const isLinkActive = (link: { href: string; exact?: boolean }) => {
    if (link.href === "/") return pathname === "/";
    if (link.exact) return pathname === link.href;
    return pathname === link.href || pathname.startsWith(link.href + "/");
  };

  return (
    <>
      <ScrollProgressLine />

      {/* Top Editorial Utility Ribbon */}
      <div className="border-b border-footer-border bg-hero text-hero-foreground">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-3 text-[11px] font-medium sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 truncate">
            <Truck className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
            <span className="truncate">
              Verified botanical apothecaries · Cash on Delivery across Nepal
            </span>
          </div>
          <div className="hidden shrink-0 items-center gap-4 sm:flex">
            <Link
              href="/download"
              className="inline-flex items-center gap-1.5 opacity-90 transition-opacity hover:opacity-100 hover:underline underline-offset-4"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Get Android App
            </Link>
            <span className="opacity-30" aria-hidden="true">
              |
            </span>
            <Link
              href="/shop/orders"
              className="opacity-85 transition-opacity hover:opacity-100 hover:underline underline-offset-4"
            >
              Track Order
            </Link>
            <span className="opacity-30" aria-hidden="true">
              |
            </span>
            <Link
              href="/seller/profile"
              className="opacity-85 transition-opacity hover:opacity-100 hover:underline underline-offset-4"
            >
              Sell on Lucent
            </Link>
          </div>
        </div>
      </div>

      <header
        className={cn(
          "sticky top-0 z-40 w-full border-b transition-[background-color,box-shadow,border-color] duration-250",
          transparentOnTop && !scrolled
            ? "border-border/50 bg-background/80 backdrop-blur-xl"
            : scrolled
              ? "border-border bg-background/92 shadow-[var(--shadow-card-hover)] backdrop-blur-xl"
              : "border-border/80 bg-background/90 backdrop-blur-xl",
          className,
        )}
      >
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link
            href="/"
            className="group flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl py-1 pr-1"
          >
            <div className="relative size-9.5 shrink-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
              <Image
                src="/logo.jpeg"
                alt="Lucent"
                width={38}
                height={38}
                className="size-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="block font-serif text-xl font-bold leading-none tracking-tight text-primary-deep sm:text-2xl">
                Lucent
              </span>
              <span className="mt-0.5 hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:block">
                Botanical Dermatology
              </span>
            </div>
          </Link>

          {/* Desktop Primary Nav with Animated Shared Pill Indicator */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-border/80 bg-card/75 p-1 shadow-[0_1px_2px_rgba(16,24,18,0.03)]"
          >
            {NAV_LINKS.map((link) => {
              const active = isLinkActive(link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm whitespace-nowrap transition-colors duration-150",
                    active
                      ? "font-semibold text-primary-deep"
                      : "font-medium text-text-secondary hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={prefersReduced ? undefined : "lucent-nav-pill"}
                      transition={{ duration: 0.28, ease: EXPO_EASE }}
                      className="absolute inset-0 -z-10 rounded-full border border-primary/20 bg-primary/10"
                    />
                  )}
                  {link.isAi && (
                    <ConsultIcon
                      className={cn(
                        "size-3.5",
                        active ? "text-accent" : "text-status-ai-fg",
                      )}
                    />
                  )}
                  <span>{link.label}</span>
                  {link.isAi && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider",
                        active
                          ? "bg-accent text-accent-foreground"
                          : "bg-status-ai-bg text-status-ai-fg",
                      )}
                    >
                      AI
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster — fits 320px+ with zero overflow */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Desktop / Tablet Search Toggle */}
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search formulations"
              aria-expanded={searchOpen}
              className={cn(
                "hidden sm:inline-flex h-11 items-center justify-center gap-2 rounded-full border px-3 transition-colors cursor-pointer",
                searchOpen
                  ? "border-primary/45 bg-primary/8 text-primary"
                  : "border-border bg-card text-text-secondary hover:border-border-strong hover:text-foreground",
              )}
            >
              <Search className="size-4" aria-hidden="true" />
              <span className="hidden xl:inline text-xs font-medium">Search</span>
            </button>

            {/* Theme Toggle */}
            <ThemeToggle className="hidden sm:inline-flex" />

            {/* Notifications (sm+ desktop/tablet; mobile accesses in drawer) */}
            {session?.user && (
              <Link
                href="/shop/notifications"
                aria-label={`Notifications${visibleUnreadCount > 0 ? `, ${visibleUnreadCount} unread` : ""}`}
                className="relative hidden sm:inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/60 transition-colors"
              >
                <Bell className="size-4.5" aria-hidden="true" />
                {visibleUnreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold tabular-nums text-white ring-2 ring-background">
                    {visibleUnreadCount > 99 ? "99+" : visibleUnreadCount}
                  </span>
                )}
              </Link>
            )}

            {/* Bag Link — always visible at 44x44px */}
            <Link
              href="/shop/cart"
              aria-label={`View bag${cartCount > 0 ? `, ${cartCount} items` : ""}`}
              className="relative inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/60 transition-colors"
            >
              <ShoppingBag className="size-4.5" aria-hidden="true" />
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={prefersReduced ? false : { scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.22, ease: EXPO_EASE }}
                  className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold tabular-nums text-primary-foreground ring-2 ring-background"
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </motion.span>
              )}
            </Link>

            {/* Account Menu / Auth CTAs */}
            {session?.user ? (
              <div className="relative hidden sm:block" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  aria-label="Open account menu"
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-full border pl-1.5 pr-3 py-1 transition-colors cursor-pointer",
                    dropdownOpen
                      ? "border-primary/50 bg-card ring-2 ring-primary/15"
                      : "border-border bg-card hover:border-primary/35",
                  )}
                >
                  {session.user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={session.user.image}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="size-7 rounded-full border border-border object-cover"
                    />
                  ) : (
                    <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {session.user.name?.[0]?.toUpperCase() || <User className="size-3.5" aria-hidden="true" />}
                    </span>
                  )}
                  <span className="hidden md:inline-block max-w-[110px] truncate text-xs font-semibold text-foreground">
                    {session.user.name?.split(" ")[0] || "Account"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 text-muted-foreground transition-transform duration-150",
                      dropdownOpen && "rotate-180 text-primary",
                    )}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {dropdownOpen && (
                    <motion.div
                      role="menu"
                      onClick={closeMenus}
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: EXPO_EASE }}
                      className="absolute right-0 mt-2 w-72 origin-top-right overflow-hidden rounded-2xl border border-border bg-card py-2 z-50 shadow-[var(--shadow-overlay)]"
                    >
                      <div className="mx-2 mb-1.5 flex items-center gap-3 rounded-xl border border-border-light bg-background px-3.5 py-3">
                        {session.user.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={session.user.image}
                            alt=""
                            className="size-10 shrink-0 rounded-full border border-border object-cover"
                          />
                        ) : (
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                            {session.user.name?.[0]?.toUpperCase() || <User className="size-4" aria-hidden="true" />}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-foreground">
                            {session.user.name || "Lucent Member"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{session.user.email}</p>
                          <span
                            className={cn(
                              "mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              isAdmin
                                ? "bg-status-ai-bg text-status-ai-fg"
                                : isSeller
                                  ? "bg-status-warning-bg text-status-warning-fg"
                                  : "bg-status-success-bg text-status-success-fg",
                            )}
                          >
                            {isAdmin ? (
                              <>
                                <ShieldCheck className="size-3" aria-hidden="true" /> Platform Admin
                              </>
                            ) : isSeller ? (
                              <>
                                <Store className="size-3" aria-hidden="true" /> Seller Account
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="size-3" aria-hidden="true" /> Member
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="border-b border-border-light px-2 py-1.5">
                          <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Admin Workspace
                          </p>
                          <Link
                            href="/admin"
                            role="menuitem"
                            className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                          >
                            <span className="flex items-center gap-2.5">
                              <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
                              <span>Admin Console</span>
                            </span>
                            <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          </Link>
                        </div>
                      )}

                      {isSeller && (
                        <div className="border-b border-border-light px-2 py-1.5">
                          <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Seller Workspace
                          </p>
                          <Link
                            href="/seller/dashboard"
                            role="menuitem"
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                          >
                            <LayoutDashboard className="size-4 text-primary" aria-hidden="true" />
                            <span>Seller Hub</span>
                          </Link>
                          <Link
                            href="/seller/products"
                            role="menuitem"
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                          >
                            <Package className="size-4 text-primary" aria-hidden="true" />
                            <span>Products</span>
                          </Link>
                          <Link
                            href="/seller/orders"
                            role="menuitem"
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                          >
                            <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
                            <span>Seller Orders</span>
                          </Link>
                        </div>
                      )}

                      <div className="px-2 py-1.5">
                        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Your Account
                        </p>
                        <Link
                          href="/shop/dashboard"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <LayoutDashboard className="size-4 text-text-secondary" aria-hidden="true" />
                          <span>Dashboard</span>
                        </Link>
                        <Link
                          href="/shop/orders"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <Package className="size-4 text-text-secondary" aria-hidden="true" />
                          <span>Orders &amp; Tracking</span>
                        </Link>
                        <Link
                          href="/shop/routine"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
                          <span>Routine Builder</span>
                        </Link>
                        <Link
                          href="/chat"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <ConsultIcon className="size-4 text-accent" />
                          <span>AI Consult</span>
                        </Link>
                        <Link
                          href="/shop/wishlist"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <Heart className="size-4 text-text-secondary" aria-hidden="true" />
                          <span>Wishlist</span>
                        </Link>
                        <Link
                          href="/shop/account"
                          role="menuitem"
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground hover:bg-background hover:text-primary transition-colors"
                        >
                          <MapPin className="size-4 text-text-secondary" aria-hidden="true" />
                          <span>Account &amp; Addresses</span>
                        </Link>
                      </div>

                      <div className="mt-1 border-t border-border-light px-2 pt-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleSignOut}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-status-danger-fg hover:bg-status-danger-bg transition-colors cursor-pointer"
                        >
                          <LogOut className="size-4" aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Button href="/sign-in" variant="ghost" size="sm">
                  Sign In
                </Button>
                <Button href="/sign-up" variant="default" size="sm" className="rounded-full px-4">
                  Join Lucent
                </Button>
              </div>
            )}

            {/* Mobile / Tablet Drawer Trigger (< lg) */}
            <button
              ref={mobileToggleRef}
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary/40 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar (Desktop/Tablet) */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EXPO_EASE }}
              className="hidden sm:block overflow-hidden border-t border-border bg-card/98"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3 sm:px-6 lg:px-8"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search cleansers, niacinamide, ceramides, or concerns..."
                    aria-label="Search formulations"
                    className="input-field-base w-full pl-10 pr-4 py-2 text-sm"
                  />
                </div>
                <Button type="submit" size="sm">
                  Search
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close search bar"
                  onClick={() => setSearchOpen(false)}
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile / Tablet Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-nav-drawer"
              ref={mobileDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EXPO_EASE }}
              className="lg:hidden fixed inset-x-0 top-[68px] bottom-0 z-50 overflow-y-auto border-t border-border bg-background px-4 pb-8 pt-4"
            >
              <form onSubmit={handleSearchSubmit} className="mb-4 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search formulations or ingredients..."
                    aria-label="Search formulations"
                    className="input-field-base w-full pl-10 pr-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" size="sm">
                  Go
                </Button>
              </form>

              <nav aria-label="Mobile primary navigation" className="space-y-1">
                {NAV_LINKS.map((link) => {
                  const active = isLinkActive(link);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeMenus}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-foreground hover:bg-card",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {link.isAi && <ConsultIcon className="size-4" />}
                        {link.label}
                      </span>
                      {link.isAi && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                            active
                              ? "bg-primary-foreground/20 text-primary-foreground"
                              : "bg-status-ai-bg text-status-ai-fg",
                          )}
                        >
                          AI
                        </span>
                      )}
                    </Link>
                  );
                })}

                <Link
                  href="/download"
                  onClick={closeMenus}
                  aria-current={pathname === "/download" ? "page" : undefined}
                  className={cn(
                    "mt-2 flex min-h-11 items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors",
                    pathname === "/download"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-primary/25 bg-primary/8 text-primary-deep hover:bg-primary/12",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Download className="size-4" aria-hidden="true" />
                    Get Android App
                  </span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                    APK
                  </span>
                </Link>
              </nav>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-2.5">
                <span className="text-xs font-semibold text-text-secondary">Appearance</span>
                <ThemeToggle showLabel />
              </div>

              {session?.user ? (
                <div className="mt-5 space-y-3 border-t border-border pt-4">
                  <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{session.user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{session.user.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-status-success-bg px-2.5 py-1 text-xs font-semibold capitalize text-status-success-fg">
                      {userRole || "Member"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/shop/dashboard"
                      onClick={closeMenus}
                      className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                    >
                      Dashboard
                    </Link>
                    <Link
                      href="/shop/orders"
                      onClick={closeMenus}
                      className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                    >
                      Orders &amp; Tracking
                    </Link>
                    <Link
                      href="/shop/wishlist"
                      onClick={closeMenus}
                      className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                    >
                      Wishlist
                    </Link>
                    <Link
                      href="/shop/notifications"
                      onClick={closeMenus}
                      className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                    >
                      Notifications{visibleUnreadCount > 0 ? ` (${visibleUnreadCount > 99 ? "99+" : visibleUnreadCount})` : ""}
                    </Link>
                    <Link
                      href="/shop/account"
                      onClick={closeMenus}
                      className="col-span-2 flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                    >
                      Account &amp; Addresses
                    </Link>

                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={closeMenus}
                        className="col-span-2 flex min-h-11 items-center justify-center rounded-xl border border-accent/30 bg-status-ai-bg px-3 text-xs font-semibold text-status-ai-fg"
                      >
                        Admin Console
                      </Link>
                    )}
                    {isSeller && (
                      <Link
                        href="/seller/dashboard"
                        onClick={closeMenus}
                        className="col-span-2 flex min-h-11 items-center justify-center rounded-xl border border-status-warning-fg/25 bg-status-warning-bg px-3 text-xs font-semibold text-status-warning-fg"
                      >
                        Seller Hub
                      </Link>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full"
                    onClick={handleSignOut}
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-border pt-4">
                  <Button href="/sign-in" variant="outline" onClick={closeMenus} className="w-full">
                    Sign In
                  </Button>
                  <Button href="/sign-up" variant="default" onClick={closeMenus} className="w-full">
                    Join Lucent
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
