"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Mail, Package, Settings, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    name: string;
    email: string;
    image?: string | null;
    role?: string | null;
  };
}

export function UserProfileModal({
  isOpen,
  onClose,
  user,
}: UserProfileModalProps) {
  const router = useRouter();
  const [imgFailed, setImgFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const role = user.role?.toLowerCase();
  const roleLabel =
    role === "admin" ? "Administrator" : role === "seller" ? "Seller" : "Customer";

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      onClose();
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Your Profile"
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-6">
        <div className="flex flex-col items-center text-center">
          {user.image && !imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt={user.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="size-20 rounded-full border-2 border-primary object-cover ring-4 ring-primary/10"
            />
          ) : (
            <div className="flex size-20 items-center justify-center rounded-full border-2 border-primary bg-muted text-primary ring-4 ring-primary/10">
              <User className="size-8" aria-hidden="true" />
            </div>
          )}

          <h3 className="mt-4 text-lg font-semibold text-foreground">
            {user.name}
          </h3>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-text-secondary">
            <Mail className="size-3.5 text-muted-foreground" aria-hidden="true" />
            {user.email}
          </p>
          {user.role && (
            <Badge
              variant={role === "seller" || role === "admin" ? "default" : "secondary"}
              className="mt-3"
            >
              {roleLabel}
            </Badge>
          )}
        </div>

        <div className="space-y-2">
          {role !== "seller" && role !== "admin" && (
            <Button
              href="/shop/dashboard"
              className="w-full justify-start"
              onClick={onClose}
            >
              <Package className="size-4" aria-hidden="true" />
              My Dashboard
            </Button>
          )}
          {role === "seller" && (
            <Button
              href="/seller/dashboard"
              className="w-full justify-start"
              onClick={onClose}
            >
              <Package className="size-4" aria-hidden="true" />
              Seller Hub Dashboard
            </Button>
          )}
          {role === "admin" && (
            <Button
              href="/admin"
              className="w-full justify-start"
              onClick={onClose}
            >
              <Package className="size-4" aria-hidden="true" />
              Admin Console
            </Button>
          )}
          <Button
            href="/shop/account"
            variant="outline"
            className="w-full justify-start"
            onClick={onClose}
          >
            <Settings className="size-4" aria-hidden="true" />
            Account & Addresses
          </Button>
          <Button
            href="/shop/orders"
            variant="outline"
            className="w-full justify-start"
            onClick={onClose}
          >
            <Package className="size-4" aria-hidden="true" />
            My Orders
          </Button>
        </div>

        <div className="border-t border-border-light pt-3">
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
            loading={signingOut}
            onClick={() => void handleSignOut()}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
