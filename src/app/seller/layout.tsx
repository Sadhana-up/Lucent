import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SellerShell } from "@/components/seller-sidebar";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect("/sign-in?callbackUrl=/seller/dashboard");
  }

  const userRole = (session.user as { role?: string }).role ?? "customer";
  const [sellerProfile, unreadCount] = await Promise.all([
    prisma.sellerProfile.findUnique({
      where: { userId: session.user.id },
    }),
    prisma.notification.count({
      where: { userId: session.user.id, readAt: null },
    }),
  ]);

  if (userRole === "admin") {
    redirect("/admin");
  }

  return (
    <SellerShell
      storeName={sellerProfile?.storeName}
      isVerified={sellerProfile?.isVerified}
      storeSlug={sellerProfile?.storeSlug}
      unreadCount={unreadCount}
    >
      {children}
    </SellerShell>
  );
}
