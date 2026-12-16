"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Spinner } from "@/components/ui/states";
import { authClient } from "@/lib/auth-client";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const passwordsMismatch =
    Boolean(password && confirmPassword) && password !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token: token || "",
      });
      if (res?.error) {
        throw new Error(res.error.message || "Invalid or expired reset link.");
      }
      setSuccess(true);
    } catch {
      setError("Invalid or expired reset link. Please request a new one.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthShell
        asideHeadline="Your password has been updated."
        asideBody="You can now sign in to your Lucent account with your new credentials."
        title="Password updated"
        subtitle="Your account credentials have been changed"
      >
        <div className="rounded-2xl border border-border bg-muted/40 p-6 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-status-success-bg text-primary">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-secondary">
            Your password has been reset successfully.
          </p>
          <Button href="/sign-in" className="w-full">
            Sign in now
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell
        asideHeadline="Reset link expired or missing."
        asideBody="Password reset tokens expire quickly for your protection. Request a fresh link to continue."
        title="Invalid reset link"
        subtitle="This password reset link is invalid or has expired"
      >
        <div className="rounded-2xl border border-status-danger-fg/25 bg-status-danger-bg/60 p-6 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger-fg">
            <Lock className="size-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-secondary">
            Request a fresh password reset email to verify your account.
          </p>
          <Button href="/forgot-password" variant="outline" className="w-full">
            Request a new link
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      asideHeadline="Choose a strong new password."
      asideBody="Use at least 8 characters combining letters, numbers, or symbols."
      title="Set new password"
      subtitle="Create a new password for your Lucent account"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="New Password" required hint="Minimum 8 characters.">
          {({ id, describedBy }) => (
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <Input
                id={id}
                aria-describedby={describedBy}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 pr-11"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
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

        <Field
          label="Confirm Password"
          required
          error={passwordsMismatch ? "Passwords do not match." : undefined}
        >
          {({ id, describedBy, invalid }) => (
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <Input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-10"
              />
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

        <Button
          type="submit"
          loading={loading}
          disabled={loading || !password || !confirmPassword || passwordsMismatch}
          className="w-full"
        >
          {loading ? "Updating password…" : "Reset password"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-secondary">
        <Link
          href="/sign-in"
          className="font-semibold text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Spinner label="Loading password reset" size="lg" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
