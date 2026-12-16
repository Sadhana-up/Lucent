"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, UserCog } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

/**
 * Floating banner shown to admins while impersonating another user.
 * Reads the active session and renders only when `impersonatedBy` is set.
 */
export function ImpersonationBanner() {
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const impersonatedBy = (
    session?.session as { impersonatedBy?: string } | null
  )?.impersonatedBy;

  if (!impersonatedBy) return null;

  const handleStop = async () => {
    setLoading(true);
    try {
      await authClient.admin.stopImpersonating();
      router.push("/admin");
      router.refresh();
    } catch (err) {
      console.error("Failed to stop impersonation:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[95] flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border border-status-warning-fg/30 bg-status-warning-bg px-4 py-2.5 text-xs font-semibold text-status-warning-fg shadow-[0_20px_48px_-12px_rgba(26,29,33,0.18)] sm:text-sm"
    >
      <UserCog className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        Impersonating <strong>{session?.user?.name}</strong> (
        {session?.user?.email})
      </span>
      <Button
        type="button"
        size="sm"
        loading={loading}
        onClick={() => void handleStop()}
        className="bg-status-warning-fg text-white hover:opacity-90"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        {loading ? "Stopping…" : "Stop Impersonating"}
      </Button>
    </div>
  );
}
