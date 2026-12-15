"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  CreditCard,
  Inbox,
  Info,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Breadcrumb,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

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
  if (type === "payment") return <CreditCard className="size-4.5" aria-hidden="true" />;
  if (type === "order_status") return <Truck className="size-4.5" aria-hidden="true" />;
  if (type === "order_created") return <Package className="size-4.5" aria-hidden="true" />;
  return <Info className="size-4.5" aria-hidden="true" />;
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
  const { toast } = useToast();
  const { data: session, isPending } = authClient.useSession();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=50", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to load notifications.");
      }
      setError("");
      setNotifications(
        Array.isArray(data.notifications) ? data.notifications : [],
      );
      setUnread(typeof data.unread === "number" ? data.unread : 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load notifications.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace("/sign-in?callbackUrl=/shop/notifications");
      return;
    }
    void load();
  }, [isPending, session?.user, router, load]);

  const markRead = async (notification: NotificationRow) => {
    if (notification.readAt) return;
    const prevRows = notifications;
    const prevUnread = unread;

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
    setUnread((count) => Math.max(0, count - 1));

    try {
      const res = await fetch(`/api/notifications/${notification.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (!res.ok) throw new Error("Failed");
      window.dispatchEvent(new Event("notifications-updated"));
    } catch {
      setNotifications(prevRows);
      setUnread(prevUnread);
      toast({ tone: "error", title: "Could not mark notification read" });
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
      if (!res.ok) throw new Error("Failed to mark notifications as read.");
      const now = new Date().toISOString();
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, readAt: item.readAt ?? now })),
      );
      setUnread(0);
      window.dispatchEvent(new Event("notifications-updated"));
      toast({ tone: "success", title: "All notifications marked read" });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to mark notifications as read.";
      setError(msg);
      toast({ tone: "error", title: "Action failed", description: msg });
    } finally {
      setMarkingAll(false);
    }
  };

  if (isPending || !session?.user) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        <StoreNavbar />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 space-y-4">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 pb-20 sm:px-6 space-y-6"
      >
        <Breadcrumb
          items={[
            { label: "Shop", href: "/shop" },
            { label: "Notifications" },
          ]}
        />

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-primary">
                <Bell className="size-4.5" aria-hidden="true" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Notifications
              </h1>
            </div>
            <p className="mt-1 text-sm text-text-secondary">
              {unread > 0
                ? `${unread} unread ${unread === 1 ? "update" : "updates"}`
                : "You are all caught up."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={refreshing}
              onClick={() => {
                setRefreshing(true);
                setError("");
                void load();
              }}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={markingAll}
              disabled={markingAll || unread === 0}
              onClick={() => void markAllRead()}
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              Mark all read
            </Button>
          </div>
        </div>

        {error && (
          <ErrorState
            title="Could not refresh notifications"
            message={error}
            onRetry={() => {
              setLoading(true);
              setError("");
              void load();
            }}
          />
        )}

        {loading ? (
          <div className="space-y-3" aria-label="Loading notifications">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : notifications.length === 0 && !error ? (
          <EmptyState
            icon={Inbox}
            title="No notifications yet"
            description="Order updates, shipping dispatches, and return status changes will appear here."
            action={<Button href="/shop">Explore Formulations</Button>}
          />
        ) : (
          <Card size="sm">
            <CardContent className="divide-y divide-border-light p-1 sm:p-2">
              {notifications.map((notification) => {
                const href = hrefFor(notification);
                const isUnread = !notification.readAt;
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => openNotification(notification)}
                    className={cn(
                      "flex w-full items-start gap-3.5 rounded-xl p-3.5 text-left transition-colors cursor-pointer sm:p-4",
                      isUnread
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        isUnread
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-text-secondary",
                      )}
                    >
                      <NotificationIcon type={notification.type} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span
                          className={cn(
                            "text-sm text-foreground leading-snug",
                            isUnread ? "font-semibold" : "font-medium",
                          )}
                        >
                          {notification.title}
                        </span>
                        {isUnread && (
                          <span
                            className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                            aria-label="Unread notification"
                          />
                        )}
                      </span>
                      <span className="mt-1 block text-xs text-text-secondary leading-relaxed">
                        {notification.body}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-muted">
                        <span>{formatDateTime(notification.createdAt)}</span>
                        {href && (
                          <span className="font-semibold text-primary">
                            View details →
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
