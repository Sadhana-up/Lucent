import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-sidebar";
import { getSession, getUserRole } from "@/lib/session";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/admin");
  }

  if (getUserRole(session.user) !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-8">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-status-danger-bg text-lg font-bold text-status-danger-fg">
            403
          </div>
          <h1 className="text-xl font-bold text-foreground">Access Restricted</h1>
          <p className="text-sm text-text-secondary">
            You are signed in as <span className="font-semibold text-foreground">{session.user.email}</span>,
            but your account does not have administrator privileges.
          </p>
          <div className="pt-2 flex justify-center">
            <Button href="/" variant="default">
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
