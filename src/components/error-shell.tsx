"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorShellProps {
  code?: string;
  title: string;
  description: string;
  onRetry?: () => void;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

export function ErrorShell({
  code,
  title,
  description,
  onRetry,
  primaryHref = "/",
  primaryLabel = "Go Home",
  secondaryHref = "/shop",
  secondaryLabel = "Browse Shop",
}: ErrorShellProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  return (
    <main
      id="main-content"
      className="flex min-h-[70vh] flex-1 items-center justify-center bg-background px-4 py-16"
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        role={onRetry ? "alert" : undefined}
        className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center outline-none sm:p-10"
      >
        <div
          className={
            onRetry
              ? "mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger-fg"
              : "mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-status-success-bg text-primary"
          }
        >
          {onRetry ? (
            <AlertCircle className="size-6" aria-hidden="true" />
          ) : (
            <Compass className="size-6" aria-hidden="true" />
          )}
        </div>

        {code && (
          <p className="mb-1.5 font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            {code}
          </p>
        )}

        <h1 className="font-serif text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-text-secondary leading-relaxed">{description}</p>

        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          {onRetry ? (
            <Button onClick={onRetry} variant="default">
              Try again
            </Button>
          ) : (
            <Button href={primaryHref} variant="default">
              {primaryLabel}
            </Button>
          )}
          <Button href={secondaryHref} variant="outline">
            {secondaryLabel}
          </Button>
        </div>
      </div>
    </main>
  );
}
