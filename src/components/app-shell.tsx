"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-provider";

interface AppShellProps {
  workspaceLabel: string;
  sidebar: (opts: { closeDrawer: () => void }) => React.ReactNode;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
}

export function AppShell({
  workspaceLabel,
  sidebar,
  children,
  headerRight,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => {
      drawerRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    });

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground lg:flex-row">
      {/* Mobile / Tablet Top Bar (< 1024px) */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open ${workspaceLabel} navigation`}
            aria-expanded={drawerOpen}
            aria-controls={drawerId}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/logo.jpeg"
              alt="Lucent"
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-lg border border-border object-cover"
            />
            <div className="min-w-0">
              <span className="block font-serif text-lg font-bold leading-none text-primary-deep">
                Lucent
              </span>
              <span className="mt-0.5 block truncate text-[11px] font-semibold uppercase tracking-wider text-primary">
                {workspaceLabel}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          {headerRight}
        </div>
      </header>

      {/* Desktop Sticky Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r border-border bg-card">
        {sidebar({ closeDrawer })}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`${workspaceLabel} navigation`}
          id={drawerId}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <div
            ref={drawerRef}
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-end border-b border-border-light px-3 py-2">
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  toggleRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="inline-flex size-10 items-center justify-center rounded-xl text-text-secondary hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto">
              {sidebar({ closeDrawer })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="min-w-0 flex-1 overflow-x-clip">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
