"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CreditCard,
  Inbox,
  Info,
  Loader2,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StoreNavbar } from "@/components/store-navbar";
import { authClient } from "@/lib/auth-client";

const C = {
  primary: "#2D5A3D",
  primaryGhost: "rgba(45, 90, 61, 0.06)",
  bg: "#FAFBFC",
  bgWarm: "#F5F3F0",
  text: "#1A1D21",
  textSecondary: "#5A5F6B",
  textMuted: "#9CA3AF",
  border: "#E5E7EB",
  borderLight: "#F0F1F3",
  accent: "#7C6BEA",
  danger: "#B54A4A",
};

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  orderId: string | null;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

function NotificationIcon({ type }: { type: string }) {
  if (type === "payment") return <CreditCard size={18} />;
  if (type === "order_status") return <Truck size={18} />;
  if (type === "order_created") return <Package size={18} />;
  return <Info size={18} />;
}

function hrefFor(notification: NotificationRow): string | null {
  if (!notification.orderId) return null;
  if (notification.data && typeof notification.data.sellerId === "string") {
    return "/seller/orders";
  }
  return `/shop/orders/${notification.orderId}`;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/notifications?limit=50");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load notifications");
      setNotifications(data.notifications ?? []);
      setUnread(data.unread ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.push("/sign-in?callbackUrl=/shop/notifications");
      return;
    }
    void load();
  }, [isPending, session?.user, router, load]);

  const markRead = async (notification: NotificationRow) => {
    if (notification.readAt) return;

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    );
    setUnread((count) => Math.max(0, count - 1));

    try {
      await fetch(`/api/notifications/${notification.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      window.dispatchEvent(new Event("notifications-updated"));
    } catch {
      void load(true);
    }
  };

  const openNotification = (notification: NotificationRow) => {
    void markRead(notification);
    const href = hrefFor(notification);
    if (href) router.push(href);
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (!res.ok) throw new Error("Failed to mark notifications as read");
      const now = new Date().toISOString();
      setNotifications((previous) => previous.map((item) => ({ ...item, readAt: item.readAt ?? now })));
      setUnread(0);
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark notifications as read");
    } finally {
      setMarkingAll(false);
    }
  };

  if (isPending || !session?.user) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: C.primary }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 font-sans" style={{ background: C.bg, color: C.text }}>
      <StoreNavbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/shop"
            className="flex items-center gap-2 text-xs font-semibold text-[#5A5F6B] hover:text-[#2D5A3D] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Shop
          </Link>
          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              void load(true);
            }}
            disabled={refreshing}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#5A5F6B] hover:text-[#2D5A3D] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Bell size={20} style={{ color: C.primary }} />
              <h1 className="text-2xl font-bold" style={{ color: C.text }}>
                Notifications
              </h1>
            </div>
            <p className="text-sm mt-1" style={{ color: C.textSecondary }}>
              {unread > 0 ? `${unread} unread` : "You are all caught up."}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={markingAll || unread === 0}
            onClick={markAllRead}
          >
            {markingAll ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <CheckCheck className="w-4 h-4 mr-1.5" />
            )}
            Mark all read
          </Button>
        </div>

        {error && (
          <div
            className="rounded-xl px-4 py-3 text-sm"
            style={{ background: "rgba(181,74,74,0.08)", color: C.danger }}
          >
            {error}
          </div>
        )}

        <Card className="glass-card rounded-2xl">
          <CardContent className="p-2 sm:p-3">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-7 h-7 animate-spin" style={{ color: C.primary }} />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
                  style={{ background: C.primaryGhost, color: C.primary }}
                >
                  <Inbox size={26} />
                </div>
                <h2 className="text-base font-semibold">No notifications yet</h2>
                <p className="text-sm mt-1 max-w-sm" style={{ color: C.textSecondary }}>
                  Order updates and payment confirmations will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: C.borderLight }}>
                {notifications.map((notification) => {
                  const href = hrefFor(notification);
                  return (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => openNotification(notification)}
                      className="w-full text-left flex items-start gap-3 p-4 rounded-xl transition-colors hover:bg-[#FAF6F0]"
                      style={{
                        background: notification.readAt ? "transparent" : C.primaryGhost,
                      }}
                    >
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          background: notification.readAt ? C.bgWarm : "rgba(45,90,61,0.12)",
                          color: notification.readAt ? C.textSecondary : C.primary,
                        }}
                      >
                        <NotificationIcon type={notification.type} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span
                            className={`text-sm ${notification.readAt ? "font-medium" : "font-bold"}`}
                            style={{ color: C.text }}
                          >
                            {notification.title}
                          </span>
                          {!notification.readAt && (
                            <span
                              className="mt-1.5 w-2 h-2 rounded-full shrink-0"
                              style={{ background: C.primary }}
                              aria-label="Unread"
                            />
                          )}
                        </span>
                        <span className="block text-sm mt-1 leading-relaxed" style={{ color: C.textSecondary }}>
                          {notification.body}
                        </span>
                        <span className="flex items-center gap-3 mt-2 text-[11px]" style={{ color: C.textMuted }}>
                          <span>
                            {new Date(notification.createdAt).toLocaleString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {href && <span className="font-semibold" style={{ color: C.primary }}>View</span>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
