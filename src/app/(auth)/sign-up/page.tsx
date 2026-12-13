"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Store, User } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Role = "customer" | "seller";

export default function SignUpPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error: signUpError } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (signUpError) {
      setError(
        signUpError.message || "Could not create your account. Please try again.",
      );
      return;
    }

    if (role === "seller") {
      router.push("/seller/profile");
    } else {
      router.push("/onboarding");
    }
    router.refresh();
  };

  const handleSocialSignUp = async (provider: "google" | "apple") => {
    await authClient.signIn.social({
      provider,
      callbackURL: role === "seller" ? "/seller/profile" : "/onboarding",
    });
  };
  const appleEnabled = process.env.NEXT_PUBLIC_APPLE_ENABLED === "true";

  return (
    <AuthShell
      asideHeadline="Build a skincare ritual rooted in ingredient clarity."
      asideBody="Join as a buyer for personalized routines and verified local apothecaries, or apply as a botanical seller."
      title="Create your account"
      subtitle="Start your Lucent marketplace experience"
    >
      <form onSubmit={handleSignUp} className="space-y-4">
        <div>
          <span className="block text-xs font-semibold text-foreground mb-2">
            Account Type
          </span>
          <div
            role="group"
            aria-label="Account type"
            className="grid grid-cols-2 gap-3"
          >
            <button
              type="button"
              aria-pressed={role === "customer"}
              onClick={() => setRole("customer")}
              className={cn(
                "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border p-3.5 text-sm font-semibold transition-colors cursor-pointer",
                role === "customer"
                  ? "border-primary bg-primary/5 text-primary-deep ring-1 ring-primary"
                  : "border-border bg-card text-text-secondary hover:border-border-strong hover:text-foreground",
              )}
            >
              <User className="size-5" aria-hidden="true" />
              Customer
            </button>
            <button
              type="button"
              aria-pressed={role === "seller"}
              onClick={() => setRole("seller")}
              className={cn(
                "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border p-3.5 text-sm font-semibold transition-colors cursor-pointer",
                role === "seller"
                  ? "border-primary bg-primary/5 text-primary-deep ring-1 ring-primary"
                  : "border-border bg-card text-text-secondary hover:border-border-strong hover:text-foreground",
              )}
            >
              <Store className="size-5" aria-hidden="true" />
              Apothecary Seller
            </button>
          </div>
        </div>

        <Field label="Full Name" required>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              type="text"
              autoComplete="name"
              required
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>

        <Field label="Email Address" required>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field
          label="Password"
          required
          hint="Use at least 8 characters."
        >
          {({ id, describedBy, invalid }) => (
            <div className="relative">
              <Input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </Field>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-status-danger-fg/25 bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-fg"
          >
            {error}
          </div>
        )}

        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border-light" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card px-2.5 text-text-muted">
            or continue with
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => void handleSocialSignUp("google")}
        >
          <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          Continue with Google
        </Button>

        {appleEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full border-foreground bg-foreground text-white hover:bg-foreground/90 hover:text-white"
            onClick={() => void handleSocialSignUp("apple")}
          >
            Continue with Apple
          </Button>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-text-secondary">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
