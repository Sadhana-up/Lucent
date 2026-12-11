"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  Bell,
  User,
  LogOut,
  ChevronDown,
  LayoutDashboard,
  Package,
  MapPin,
  Sparkles,
  Store,
  ShieldCheck,
  Menu,
  X,
  Search,
  CheckCircle2,
  Heart,
  SlidersHorizontal,
  ArrowUpRight,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const C = {
  primary: "#2D5A3D",
  primaryLight: "#3D7A52",
  primaryDark: "#1E3D2A",
  primaryGhost: "rgba(45, 90, 61, 0.08)",
  accent: "#7C6BEA",
  bg: "#FAF6F0",
  bgWarm: "#F5EFEB",
  text: "#1A1D21",
  textSecondary: "#5A5F6B",
  textMuted: "#8C8C85",
  border: "#EAE2D9",
  borderLight: "#F4EFE7",
  danger: "#B54A4A",
};

interface StoreNavbarProps {
  className?: string;
  transparentOnTop?: boolean;
}

export function StoreNavbar({ className = "", transparentOnTop = false }: StoreNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Monitor scroll for header background
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Sync cart count — always server-side when logged in; zero when logged out
  useEffect(() => {
    if (isPending) return;

    const fetchCartCount = async () => {
      if (session?.user) {
        try {
          const res = await fetch("/api/cart");
          if (res.ok) {
            const data = await res.json();
            const count = (data.items ?? []).reduce(
              (acc: number, item: { quantity?: number }) => acc + (item.quantity || 1),
              0
            );
            setCartCount(count);
          } else {
            setCartCount(0);
          }
        } catch {
          setCartCount(0);
        }
        return;
      }

      try {
        localStorage.removeItem("lucent_cart");
      } catch {}
      setCartCount(0);
    };

    fetchCartCount();

    const handleStorage = () => fetchCartCount();
    window.addEventListener("storage", handleStorage);
    window.addEventListener("cart-updated", handleStorage);
    window.addEventListener("focus", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("cart-updated", handleStorage);
      window.removeEventListener("focus", handleStorage);
    };
  }, [session?.user, isPending]);

  // Notification badge — refreshed on navigation, focus and after the inbox
  // marks something read. No socket/push is required.
  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      setUnreadCount(0);
      return;
    }

    let active = true;
    const loadUnread = async () => {
      try {
        const res = await fetch("/api/notifications?limit=1");
        if (!res.ok) return;
        const data = await res.json();
        if (active) setUnreadCount(data.unread ?? 0);
      } catch {
        // A badge failure must never break navigation.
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

  // Click outside + Escape listener for user dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    if (dropdownOpen || mobileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen, mobileMenuOpen]);

  // Close menus helper for navigation links
  const closeMenus = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    setCartCount(0);
    try {
      localStorage.removeItem("lucent_cart");
    } catch {}
    try {
      await authClient.signOut();
    } catch (err) {
      console.error("Sign out error:", err);
    }
    router.push("/sign-in");
    router.refresh();
  };

  const userRole = (session?.user as { role?: string })?.role;
  const isSeller = userRole === "seller";
  const isAdmin = userRole === "admin";

  const navLinks = [
    { label: "Shop", href: "/shop", exact: true },
    { label: "Apothecaries", href: "/shops" },
    { label: "AI Consult", href: "/chat", badge: "AI" },
    { label: "Routine Builder", href: "/shop/routine" },
  ];

  const isLinkActive = (link: { href: string; exact?: boolean }) => {
    if (link.href === "/") return pathname === "/";
    if (link.href.startsWith("/#")) return false;
    if (link.exact) {
      // Avoid matching /shop/routine or /shop/cart when on /shop
      return pathname === link.href;
    }
    return pathname === link.href || pathname.startsWith(link.href + "/");
  };

  const headerBg =
    transparentOnTop && !scrolled
      ? "rgba(250, 246, 240, 0.55)"
      : "rgba(250, 246, 240, 0.88)";

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${className}`}
      style={{
        background: headerBg,
        backdropFilter: "blur(20px) saturate(1.6)",
        WebkitBackdropFilter: "blur(20px) saturate(1.6)",
        borderBottom: `1px solid ${scrolled ? "rgba(234, 226, 217, 0.9)" : "rgba(234, 226, 217, 0.45)"}`,
        boxShadow: scrolled ? "0 8px 30px -12px rgba(26, 29, 33, 0.08)" : "none",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        {/* Brand identity */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="relative h-9 w-9 overflow-hidden rounded-xl border border-[#EAE2D9] bg-white shadow-xs transition-transform duration-300 group-hover:scale-[1.03]">
            <img
              src="/logo.jpeg"
              alt="Lucent Logo"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col">
            <span
              className="font-serif text-2xl font-bold tracking-tight leading-none transition-colors"
              style={{ color: C.primaryDark }}
            >
              Lucent
            </span>
            <span
              className="text-[9px] uppercase tracking-[0.22em] font-semibold mt-0.5"
              style={{ color: C.textMuted }}
            >
              Botanical Dermatology
            </span>
          </div>
        </Link>

        {/* Center editorial navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 lg:gap-1.5">
          {navLinks.map((link) => {
            const active = isLinkActive(link);
            return (
              <Link
                key={link.label}
                href={link.href}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] transition-all duration-200 whitespace-nowrap ${
                  active
                    ? "font-semibold text-[#1E3D2A] bg-[#2D5A3D]/[0.08]"
                    : "font-medium text-[#5A5F6B] hover:text-[#1A1D21] hover:bg-white/70"
                }`}
              >
                <span>{link.label}</span>
                {link.badge && (
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full leading-none ${
                      active
                        ? "bg-[#7C6BEA] text-white"
                        : "bg-[#7C6BEA]/12 text-[#6352CA]"
                    }`}
                  >
                    {link.badge}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                    style={{ background: C.primary }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right action group */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Quick search button */}
          <Link
            href="/shop"
            title="Browse formulations"
            aria-label="Browse formulations"
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all text-[#5A5F6B] hover:text-[#1E3D2A] hover:bg-white border border-transparent hover:border-[#EAE2D9]"
          >
            <Search size={16} />
          </Link>

          {/* Notifications inbox */}
          {session?.user && (
            <Link
              href="/shop/notifications"
              className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all text-[#1E3D2A] bg-white/90 hover:bg-white border border-[#EAE2D9] shadow-2xs hover:border-[#2D5A3D]/40"
              title="Notifications"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold tabular-nums text-white rounded-full flex items-center justify-center shadow-xs ring-2 ring-[#FAF6F0]"
                  style={{ background: C.danger }}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          )}

          {/* Cart Icon with reactive counter badge */}
          <Link
            href="/shop/cart"
            className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all text-[#1E3D2A] bg-white/90 hover:bg-white border border-[#EAE2D9] shadow-2xs hover:border-[#2D5A3D]/40"
            title="View Bag"
            aria-label={`View bag${cartCount > 0 ? `, ${cartCount} items` : ""}`}
          >
            <ShoppingBag size={16} />
            {cartCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold tabular-nums text-white rounded-full flex items-center justify-center shadow-xs ring-2 ring-[#FAF6F0]"
                style={{ background: C.primary }}
              >
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {/* User Account / Sign In State */}
          {session?.user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border transition-all duration-200 cursor-pointer ${
                  dropdownOpen
                    ? "border-[#2D5A3D]/50 bg-white shadow-sm ring-2 ring-[#2D5A3D]/10"
                    : "border-[#EAE2D9] bg-white/90 hover:bg-white hover:border-[#2D5A3D]/30"
                }`}
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
              >
                {session.user.image ? (
                  <img
                    src={session.user.image}
                    alt={session.user.name || "User"}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#EAE2D9]"
                  />
                ) : (
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ background: "linear-gradient(135deg, #2D5A3D, #3D7A52)" }}
                  >
                    {session.user.name?.[0]?.toUpperCase() || <User size={13} />}
                  </div>
                )}
                <span className="text-xs font-semibold text-[#1A1D21] max-w-[85px] sm:max-w-[110px] truncate hidden sm:inline-block">
                  {session.user.name?.split(" ")[0] || "Account"}
                </span>
                <ChevronDown
                  size={13}
                  className={`text-[#8C8C85] transition-transform duration-200 ${
                    dropdownOpen ? "rotate-180 text-[#2D5A3D]" : ""
                  }`}
                />
              </button>

              {/* Floating Luxury Account Dropdown Menu */}
              {dropdownOpen && (
                <div
                  onClick={closeMenus}
                  className="absolute right-0 mt-2.5 w-72 bg-white rounded-2xl border border-[#EAE2D9] py-2 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                  style={{
                    boxShadow: "0 20px 50px -12px rgba(26, 29, 33, 0.16), 0 4px 12px rgba(26, 29, 33, 0.04)",
                  }}
                >
                  {/* User Profile Header Card */}
                  <div className="mx-2 mb-1.5 px-3.5 py-3 rounded-xl bg-[#FAF6F0] border border-[#EAE2D9]/70 flex items-center gap-3">
                    {session.user.image ? (
                      <img
                        src={session.user.image}
                        alt={session.user.name || "User"}
                        className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                      />
                    ) : (
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-xs shrink-0"
                        style={{ background: "linear-gradient(135deg, #2D5A3D, #3D7A52)" }}
                      >
                        {session.user.name?.[0]?.toUpperCase() || <User size={16} />}
                      </div>
                    )}
                    <div className="truncate flex-1">
                      <p className="text-xs font-bold text-[#1A1D21] truncate">
                        {session.user.name || "Lucent Member"}
                      </p>
                      <p className="text-[11px] text-[#8C8C85] truncate">{session.user.email}</p>
                      <span
                        className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full mt-1"
                        style={{
                          background: isAdmin
                            ? "rgba(124, 107, 234, 0.12)"
                            : isSeller
                            ? "rgba(217, 119, 6, 0.12)"
                            : "rgba(45, 90, 61, 0.1)",
                          color: isAdmin ? "#6352CA" : isSeller ? "#B45309" : "#2D5A3D",
                        }}
                      >
                        {isAdmin ? (
                          <>
                            <ShieldCheck size={10} /> Platform Admin
                          </>
                        ) : isSeller ? (
                          <>
                            <Store size={10} /> Verified Artisan
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={10} /> Verified Member
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Role-Specific Workspaces */}
                  {isAdmin && (
                    <div className="px-2 py-1.5 border-b border-[#EAE2D9]/60">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8C85]">
                        Admin Workspace
                      </p>
                      <Link
                        href="/admin"
                        className="flex items-center justify-between px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <ShieldCheck size={14} className="text-[#7C6BEA]" />
                          <span>Admin Control Center</span>
                        </span>
                        <ArrowUpRight size={12} className="text-[#8C8C85]" />
                      </Link>
                    </div>
                  )}

                  {isSeller && (
                    <div className="px-2 py-1.5 border-b border-[#EAE2D9]/60">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8C85]">
                        Seller Workspace
                      </p>
                      <Link
                        href="/seller/dashboard"
                        className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                      >
                        <LayoutDashboard size={14} className="text-[#2D5A3D]" />
                        <span>Seller Hub</span>
                      </Link>
                      <Link
                        href="/seller/products"
                        className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                      >
                        <Package size={14} className="text-[#2D5A3D]" />
                        <span>My Formulations</span>
                      </Link>
                      <Link
                        href="/seller/orders"
                        className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                      >
                        <ShoppingBag size={14} className="text-[#2D5A3D]" />
                        <span>Customer Orders</span>
                      </Link>
                    </div>
                  )}

                  {/* Standard Buyer Links */}
                  <div className="px-2 py-1.5">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C8C85]">
                      Your Rituals & Orders
                    </p>
                    <Link
                      href="/shop/routine"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <SlidersHorizontal size={14} className="text-[#2D5A3D]" />
                      <span>Daily Routine Builder</span>
                    </Link>
                    <Link
                      href="/chat"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <Sparkles size={14} className="text-[#7C6BEA]" />
                      <span>AI Skin Diagnostic</span>
                    </Link>
                    <Link
                      href="/shop/dashboard"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <LayoutDashboard size={14} className="text-[#5A5F6B]" />
                      <span>Account Overview</span>
                    </Link>
                    <Link
                      href="/shop/orders"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <Package size={14} className="text-[#5A5F6B]" />
                      <span>Orders & Tracking</span>
                    </Link>
                    <Link
                      href="/shop/notifications"
                      className="flex items-center justify-between gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell size={14} className="text-[#5A5F6B]" />
                        <span>Notifications</span>
                      </span>
                      {unreadCount > 0 && (
                        <span
                          className="min-w-[18px] h-[18px] px-1 text-[10px] font-bold tabular-nums text-white rounded-full flex items-center justify-center"
                          style={{ background: C.danger }}
                        >
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/shop/wishlist"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <Heart size={14} className="text-[#5A5F6B]" />
                      <span>Saved Wishlist</span>
                    </Link>
                    <Link
                      href="/shop/account"
                      className="flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[#1A1D21] rounded-xl hover:bg-[#FAF6F0] hover:text-[#2D5A3D] transition-colors"
                    >
                      <MapPin size={14} className="text-[#5A5F6B]" />
                      <span>Addresses & Skin Profile</span>
                    </Link>
                  </div>

                  {/* Direct Logout */}
                  <div className="px-2 pt-1.5 border-t border-[#EAE2D9]/70 mt-1">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <LogOut size={14} className="text-rose-600" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/sign-in"
                className="text-xs font-semibold text-[#5A5F6B] hover:text-[#1E3D2A] px-3 py-2 rounded-full transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="text-xs font-semibold text-white px-4 py-2 rounded-full shadow-xs transition-all hover:brightness-110"
                style={{ background: "linear-gradient(135deg, #1E3D2A, #2D5A3D)" }}
              >
                Join Lucent
              </Link>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-[#1A1D21] bg-white/90 hover:bg-white border border-[#EAE2D9] transition-colors"
            aria-label="Toggle mobile menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div
          onClick={closeMenus}
          className="md:hidden bg-[#FAF6F0]/95 backdrop-blur-xl border-b border-[#EAE2D9] px-4 pt-2 pb-6 space-y-4 shadow-xl"
        >
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => {
              const active = isLinkActive(link);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#2D5A3D] text-white shadow-xs"
                      : "text-[#1A1D21] hover:bg-white"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.badge && (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        active ? "bg-white/20 text-white" : "bg-[#7C6BEA]/15 text-[#6352CA]"
                      }`}
                    >
                      {link.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {session?.user && (
            <div className="pt-3 border-t border-[#EAE2D9] space-y-2.5">
              <div className="px-3.5 py-2.5 bg-white rounded-2xl border border-[#EAE2D9] flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1A1D21] truncate">{session.user.name}</p>
                  <p className="text-[11px] text-[#8C8C85] truncate">{session.user.email}</p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#2D5A3D]/10 text-[#2D5A3D] shrink-0">
                  {userRole || "Member"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/shop/dashboard"
                  className="px-3 py-2.5 bg-white rounded-xl text-xs font-semibold text-center border border-[#EAE2D9] hover:border-[#2D5A3D]/30"
                >
                  Dashboard
                </Link>
                <Link
                  href="/shop/orders"
                  className="px-3 py-2.5 bg-white rounded-xl text-xs font-semibold text-center border border-[#EAE2D9] hover:border-[#2D5A3D]/30"
                >
                  My Orders
                </Link>
                <Link
                  href="/shop/notifications"
                  className="px-3 py-2.5 bg-white rounded-xl text-xs font-semibold text-center border border-[#EAE2D9] hover:border-[#2D5A3D]/30"
                >
                  Notifications{unreadCount > 0 ? ` (${unreadCount > 99 ? "99+" : unreadCount})` : ""}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="col-span-2 px-3 py-2.5 bg-[#7C6BEA]/10 text-[#5B4BC7] rounded-xl text-xs font-semibold text-center border border-[#7C6BEA]/25"
                  >
                    Admin Control Center
                  </Link>
                )}
                {isSeller && (
                  <Link
                    href="/seller/dashboard"
                    className="col-span-2 px-3 py-2.5 bg-amber-50 text-amber-900 rounded-xl text-xs font-semibold text-center border border-amber-200"
                  >
                    Seller Portal
                  </Link>
                )}
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2.5 px-4 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
