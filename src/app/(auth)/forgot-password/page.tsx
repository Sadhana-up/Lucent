"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Spinner } from "@/components/ui/states";
import { authClient } from "@/lib/auth-client";

function ForgotPasswordContent() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      await authClient.requestPasswordReset({
        email: trimmed,
        redirectTo: "/reset-password",
      });
      setSent(true);
    } catch {
      // Never disclose account existence on reset requests
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthShell
        asideHeadline="Account recovery with zero friction."
        asideBody="Check your inbox for a secure one-time link to set a fresh password."
        title="Check your email"
        subtitle="Password reset instructions sent"
      >
        <div className="rounded-2xl border border-border bg-muted/40 p-6 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-status-success-bg text-primary">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </div>
          <p className="text-sm text-text-secondary leading-relaxed">
            If an account exists for{" "}
            <strong className="text-foreground">{email}</strong>, we&apos;ve
            sent a password reset link.
          </p>
          <Button variant="outline" href="/sign-in" className="w-full">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to sign in
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      asideHeadline="Recover access safely."
      asideBody="Enter the email registered with your Lucent account and we will send you a time-limited reset link."
      title="Reset your password"
      subtitle="Enter your email address to receive a reset link"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email Address" required error={error || undefined}>
          {({ id, describedBy, invalid }) => (
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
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
                className="pl-10"
              />
            </div>
          )}
        </Field>

        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Sending reset link…" : "Send reset link"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-text-secondary">
        Remember your password?{" "}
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

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Spinner label="Loading password recovery" size="lg" />
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
