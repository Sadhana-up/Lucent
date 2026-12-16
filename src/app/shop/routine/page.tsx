"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  FlaskConical,
  Info,
  Leaf,
  Loader2,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  StickyNote,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Button } from "@/components/ui/button";
import {
  EXPO_EASE,
  MountReveal,
  ScrollReveal,
  ScrollStaggerItem,
} from "@/components/motion/primitives";
import { cn, formatCurrency } from "@/lib/utils";
import { analyseRoutine, streakFromDays, TIME_OF_DAY, type TimeOfDay } from "@/lib/routine";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type ProductInfo = {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  image: string | null;
  category: string | null;
  ingredients: string | null;
  skinType: string | null;
  skinConcerns: string | null;
  stock?: number;
  matchScore?: number;
};

type Step = {
  id: string;
  productId: string;
  timeOfDay: string;
  stepOrder: number;
  notes: string | null;
  titleSnapshot: string;
  imageSnapshot: string | null;
  priceSnapshot: number;
  completedToday: boolean;
  product: ProductInfo | null;
};

type Routine = {
  id: string;
  name: string;
  description: string | null;
  skinType: string | null;
  concerns: string | null;
  isArchived: boolean;
  steps: Step[];
  completions: { stepId: string; day: string }[];
};

type Toast = { id: number; kind: "success" | "error"; message: string };
type PickerState = {
  open: boolean;
  time: TimeOfDay;
  tab: "browse" | "recommended";
  query: string;
  category: string | null;
};
type WeekDay = { key: string; letter: string; label: string; done: boolean; today: boolean };

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const CSS = `
.rt-step:not(:last-child)::before {
  content: ""; position: absolute; left: 29px; top: 50px; bottom: -14px; width: 1.5px;
  background: var(--border); border-radius: 2px;
}
.rt-step.rt-done:not(:last-child)::before { background: var(--primary); opacity: 0.4; }
.rt-note { background: transparent; border-bottom: 1px dashed transparent; transition: border-color .15s, background-color .15s; }
.rt-note:hover { border-bottom-color: var(--border-strong); }
.rt-note:focus { border-bottom-color: var(--primary); background: var(--card); }
.rt-flash { animation: rt-flash 1.1s ease-out 2; }
@keyframes rt-flash { 0% { box-shadow: 0 0 0 0 rgba(180,83,9,0.35); } 100% { box-shadow: 0 0 0 12px rgba(180,83,9,0); } }
`;

const periodLabel = (p: string) => (p === "MORNING" ? "Morning" : "Evening");
const effectivePrice = (p: { price: number; discountPrice: number | null }) =>
  p.discountPrice != null && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;
const splitList = (value: string | null | undefined) =>
  (value ?? "")
    .split(/[,;|]/)
    .map((v) => v.trim())
    .filter(Boolean);
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const defaultPeriod = () => (new Date().getHours() < 15 ? "MORNING" : "EVENING") as TimeOfDay;
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const statusOf = (err: unknown) => (err as { status?: number } | null)?.status;

type RawRecord = Record<string, unknown>;

const normaliseProduct = (raw: unknown): ProductInfo => {
  const p = (raw ?? {}) as RawRecord;
  const catObj = p.category as RawRecord | string | null | undefined;
  const category = typeof catObj === "object" && catObj ? catObj.name : catObj;
  const images = Array.isArray(p.images) ? (p.images as RawRecord[]) : undefined;
  return {
    id: String(p.id ?? ""),
    title: String(p.title ?? ""),
    slug: String(p.slug ?? ""),
    price: Number(p.price ?? 0),
    discountPrice: p.discountPrice != null ? Number(p.discountPrice) : null,
    image: (p.image as string | null | undefined) ?? (images?.[0]?.url as string | null | undefined) ?? null,
    category: typeof category === "string" ? category : null,
    ingredients: (p.ingredients as string | null | undefined) ?? null,
    skinType: (p.skinType as string | null | undefined) ?? null,
    skinConcerns: (p.skinConcerns as string | null | undefined) ?? null,
    stock: typeof p.stock === "number" ? p.stock : undefined,
    matchScore: typeof p.matchScore === "number" ? p.matchScore : undefined,
  };
};

const normaliseRoutine = (raw: unknown): Routine => {
  const r = (raw ?? {}) as RawRecord & { steps?: unknown[]; completions?: { stepId: string; day: string }[] };
  return {
    id: String(r.id ?? ""),
    name: String(r.name ?? ""),
    description: (r.description as string | null | undefined) ?? null,
    skinType: (r.skinType as string | null | undefined) ?? null,
    concerns: (r.concerns as string | null | undefined) ?? null,
    isArchived: Boolean(r.isArchived),
    completions: Array.isArray(r.completions) ? r.completions : [],
    steps: (Array.isArray(r.steps) ? r.steps : []).map((rawStep) => {
      const s = rawStep as RawRecord;
      return {
        id: String(s.id ?? ""),
        productId: String(s.productId ?? ""),
        timeOfDay: String(s.timeOfDay ?? "MORNING"),
        stepOrder: Number(s.stepOrder ?? 0),
        notes: (s.notes as string | null | undefined) ?? null,
        titleSnapshot: String(s.titleSnapshot ?? ""),
        imageSnapshot: (s.imageSnapshot as string | null | undefined) ?? null,
        priceSnapshot: Number(s.priceSnapshot ?? 0),
        completedToday: Boolean(s.completedToday),
        product: s.product ? normaliseProduct(s.product) : null,
      };
    }),
  };
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as T;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/* -------------------------------------------------------------------------- */
/*  Small presentational components                                           */
/* -------------------------------------------------------------------------- */

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <style>{CSS}</style>
      <StoreNavbar />
      <div className="flex-1 pb-20">{children}</div>
      <StoreFooter />
    </div>
  );
}

function ProgressRing({
  value,
  size = 64,
  stroke = 5.5,
  track = "rgba(255,255,255,0.18)",
  color = "#fff",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  track?: string;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }}
          transition={{ duration: 0.55, ease: EXPO_EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

function WeekStrip({ days }: { days: WeekDay[] }) {
  return (
    <ul className="flex items-center gap-2 sm:gap-2.5" aria-label="Check-ins over the last 7 days">
      {days.map((d) => (
        <li key={d.key} className="flex flex-col items-center gap-1" title={d.label}>
          <span
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-all",
              d.done
                ? "bg-white text-[#1B3B27] shadow-xs"
                : d.today
                  ? "border border-dashed border-white/70 bg-white/5 text-white"
                  : "bg-white/10 text-white/55",
            )}
          >
            {d.done ? <Check size={13} strokeWidth={3} aria-label="Checked in" /> : null}
          </span>
          <span className={cn("text-[10px] tracking-wide", d.today ? "font-bold text-white" : "text-white/60")}>
            {d.letter}
          </span>
        </li>
      ))}
    </ul>
  );
}

function RoutineSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8 sm:px-6" aria-busy="true" aria-label="Loading your routines">
      <div className="space-y-3">
        <div className="skeleton h-3 w-32 rounded-full" />
        <div className="skeleton h-10 w-64 rounded-xl" />
        <div className="skeleton h-4 w-96 max-w-full rounded-lg" />
      </div>
      <div className="flex gap-2">
        <div className="skeleton h-9 w-36 rounded-full" />
        <div className="skeleton h-9 w-28 rounded-full" />
      </div>
      <div className="skeleton h-60 rounded-[28px]" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="skeleton h-96 rounded-3xl" />
        <div className="skeleton h-96 rounded-3xl" />
      </div>
    </div>
  );
}

function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  const prefersReduced = useReducedMotion();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout={!prefersReduced}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EXPO_EASE }}
            role={t.kind === "error" ? "alert" : "status"}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground shadow-[var(--shadow-overlay)]"
          >
            {t.kind === "error" ? (
              <AlertTriangle size={16} className="shrink-0 text-status-danger-fg" />
            ) : (
              <CheckCircle2 size={16} className="shrink-0 text-primary" />
            )}
            <span className="min-w-0">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="-mr-1 ml-1 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancelRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <motion.div
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18, ease: EXPO_EASE }}
        className="absolute inset-0 bg-black/55 backdrop-blur-xs"
        onClick={onCancel}
        aria-hidden="true"
      />
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
        transition={{ duration: 0.22, ease: EXPO_EASE }}
        className="relative w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-foreground shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger-fg">
          <Trash2 size={18} />
        </div>
        <h2 id="confirm-title" className="font-serif text-xl font-bold">{title}</h2>
        <p id="confirm-body" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
        <div className="mt-6 flex gap-3">
          <Button
            ref={cancelRef}
            type="button"
            variant="secondary"
            onClick={onCancel}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            loading={busy}
            onClick={onConfirm}
            className="flex-1 bg-destructive text-white hover:bg-[#A63535]"
          >
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

function ProductRow({
  product,
  adding,
  locked,
  featured,
  onAdd,
}: {
  product: ProductInfo;
  adding: boolean;
  locked: boolean;
  featured?: boolean;
  onAdd: () => void;
}) {
  const soldOut = (product.stock ?? 1) === 0;
  const price = effectivePrice(product);
  const discounted = price < product.price;
  const tags = [product.skinType, ...splitList(product.skinConcerns)].filter(Boolean).slice(0, 3) as string[];

  return (
    <li className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-border-strong hover:bg-muted/50">
      {product.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.image}
          alt=""
          className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-status-success-bg text-primary">
          <Leaf size={18} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-foreground">{product.title}</p>
          {featured && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-ai-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-status-ai-fg">
              <Award size={10} /> Top match
            </span>
          )}
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
          <span className="truncate">{product.category ?? "Formulation"}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(price)}</span>
          {discounted && <s className="opacity-70 tabular-nums">{formatCurrency(product.price)}</s>}
          {product.matchScore ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-primary">{product.matchScore}% match</span>
            </>
          ) : null}
        </p>
        {tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <Button
        type="button"
        size="sm"
        disabled={locked || soldOut}
        loading={adding}
        onClick={onAdd}
        aria-label={`Add ${product.title}`}
        className="min-w-[78px]"
      >
        {!adding && (soldOut ? "Sold out" : (<><Plus size={14} /> Add</>))}
      </Button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function RoutinePage() {
  const prefersReduced = useReducedMotion();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState<null | "empty" | "template">(null);
  const [showArchived, setShowArchived] = useState(false);
  const [catalog, setCatalog] = useState<ProductInfo[]>([]);
  const [picker, setPicker] = useState<PickerState>({ open: false, time: "MORNING", tab: "browse", query: "", category: null });
  const [suggestions, setSuggestions] = useState<ProductInfo[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedCount, setAddedCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [issuesOverride, setIssuesOverride] = useState<{ routineId: string; expanded: boolean } | null>(null);
  const [showAllIssues, setShowAllIssues] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const toastId = useRef(0);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ------------------------------ notifications ----------------------------- */

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const pushToast = useCallback((kind: Toast["kind"], message: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, kind, message }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3600);
  }, []);
  const fail = (err: unknown, fallback: string) => pushToast("error", err instanceof Error ? err.message : fallback);

  /* --------------------------------- loading -------------------------------- */

  const load = useCallback(async () => {
    try {
      const data = await api<{ routines: unknown[] }>("/api/routines");
      const list = (data.routines ?? []).map(normaliseRoutine);
      setRoutines(list);
      setLoadError("");
      setActiveId((current) =>
        current && list.some((r) => r.id === current) ? current : ((list.find((r) => !r.isArchived) ?? list[0])?.id ?? null),
      );
    } catch (err) {
      if (statusOf(err) === 401) setNeedsSignIn(true);
      else setLoadError(err instanceof Error ? err.message : "Failed to load routines");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let activeLoad = true;
    Promise.resolve().then(() => {
      if (activeLoad) void load();
    });
    api<{ products: unknown[] } | unknown[]>("/api/products")
      .then((data) => setCatalog((Array.isArray(data) ? data : (data.products ?? [])).map(normaliseProduct)))
      .catch(() => setCatalog([]));
    return () => {
      activeLoad = false;
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, [load]);

  const active = routines.find((r) => r.id === activeId) ?? null;
  const activeRoutineId = active?.id;

  /* ------------------------------ picker effects ---------------------------- */

  const closePicker = useCallback(() => {
    setPicker((p) => ({ ...p, open: false }));
    lastFocus.current?.focus?.();
  }, []);

  const openPicker = (time?: TimeOfDay) => {
    lastFocus.current = document.activeElement as HTMLElement | null;
    setAddedCount(0);
    setPicker({ open: true, time: time ?? defaultPeriod(), tab: "browse", query: "", category: null });
  };

  useEffect(() => {
    if (!picker.open || picker.tab !== "recommended" || !activeRoutineId) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setSuggestionsLoading(true);
        return api<{ suggestions: unknown[] }>(`/api/routines/${activeRoutineId}/suggestions`);
      })
      .then((data) => {
        if (!cancelled) setSuggestions((data.suggestions ?? []).map(normaliseProduct));
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setSuggestionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [picker.open, picker.tab, activeRoutineId]);

  useEffect(() => {
    if (picker.open && picker.tab === "browse" && window.matchMedia("(min-width: 640px)").matches) {
      searchRef.current?.focus();
    }
  }, [picker.open, picker.tab]);

  useEffect(() => {
    if (!picker.open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closePicker();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [picker.open, closePicker]);

  /* --------------------------- misc transient effects ----------------------- */

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!confirmRemoveId) return;
    const t = setTimeout(() => setConfirmRemoveId(null), 3500);
    return () => clearTimeout(t);
  }, [confirmRemoveId]);

  useEffect(() => {
    if (!highlightIds.length) return;
    const t = setTimeout(() => setHighlightIds([]), 2400);
    return () => clearTimeout(t);
  }, [highlightIds]);

  /* -------------------------------- derived data ---------------------------- */

  const analysis = useMemo(
    () => analyseRoutine(active?.steps ?? [], active?.skinType),
    [active?.steps, active?.skinType],
  );

  const hasWarnings = analysis.issues.some((i) => i.level === "warning");
  const issuesExpanded =
    issuesOverride?.routineId === (activeRoutineId ?? "") ? issuesOverride.expanded : hasWarnings;

  const usedIds = useMemo(() => new Set(active?.steps.map((s) => s.productId) ?? []), [active?.steps]);

  const doneCount = useMemo(() => active?.steps.filter((s) => s.completedToday).length ?? 0, [active?.steps]);

  const cartCost = useMemo(
    () =>
      (active?.steps ?? [])
        .filter((s) => s.product && (s.product.stock ?? 1) > 0)
        .reduce((sum, s) => sum + effectivePrice(s.product as ProductInfo), 0),
    [active?.steps],
  );

  const week = useMemo<WeekDay[]>(() => {
    const days = new Set((active?.completions ?? []).map((c) => String(c.day).slice(0, 10)));
    const out: WeekDay[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      out.push({
        key,
        letter: d.toLocaleDateString("en-US", { weekday: "narrow" }),
        label: d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
        done: i === 0 ? doneCount > 0 : days.has(key),
        today: i === 0,
      });
    }
    return out;
  }, [active?.completions, doneCount]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    catalog.forEach((p) => {
      if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [catalog]);

  const browseResults = useMemo(() => {
    const q = picker.query.trim().toLowerCase();
    return catalog
      .filter((p) => !usedIds.has(p.id))
      .filter((p) => !picker.category || p.category === picker.category)
      .filter((p) => !q || `${p.title} ${p.category ?? ""} ${p.skinConcerns ?? ""} ${p.ingredients ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => Number((a.stock ?? 1) === 0) - Number((b.stock ?? 1) === 0))
      .slice(0, q ? 30 : 24);
  }, [catalog, picker.query, picker.category, usedIds]);

  const recommended = useMemo(() => suggestions.filter((p) => !usedIds.has(p.id)), [suggestions, usedIds]);

  /* --------------------------------- actions -------------------------------- */

  const replaceActive = (updated: unknown) => {
    const normalised = normaliseRoutine(updated);
    setRoutines((prev) => prev.map((r) => (r.id === normalised.id ? normalised : r)));
  };

  const createRoutine = async (kind: "empty" | "template") => {
    setCreating(kind);
    try {
      const created = await api<{ id: string }>("/api/routines", jsonInit("POST", { name: newName.trim() || "My Daily Routine", template: kind === "template" }));
      await load();
      setActiveId(created.id);
      setNewName("");
      pushToast(
        "success",
        kind === "template" ? "Starter routine built from your skin profile. Edit anything you like." : "Routine created. Add your first step when you're ready.",
      );
    } catch (err) {
      fail(err, "Failed to create routine");
    } finally {
      setCreating(null);
    }
  };

  const addStep = async (product: ProductInfo) => {
    if (!active) return;
    setBusy(true);
    setAddingId(product.id);
    try {
      replaceActive(await api<unknown>(`/api/routines/${active.id}/steps`, jsonInit("POST", { productId: product.id, timeOfDay: picker.time })));
      setAddedCount((n) => n + 1);
      pushToast("success", `${product.title} added to ${periodLabel(picker.time).toLowerCase()}.`);
      setPicker((p) => ({ ...p, query: "" }));
    } catch (err) {
      fail(err, "Failed to add product");
    } finally {
      setBusy(false);
      setAddingId(null);
    }
  };

  const removeStep = async (step: Step) => {
    if (!active) return;
    setConfirmRemoveId(null);
    try {
      replaceActive(await api<unknown>(`/api/routines/${active.id}/steps/${step.id}`, { method: "DELETE" }));
      pushToast("success", `${step.product?.title ?? step.titleSnapshot} removed.`);
    } catch (err) {
      fail(err, "Failed to remove step");
    }
  };

  const moveStep = async (step: Step, direction: -1 | 1) => {
    if (!active) return;
    const ordered = [...active.steps].sort((a, b) => a.stepOrder - b.stepOrder);
    const slots = ordered.map((s, i) => (s.timeOfDay === step.timeOfDay ? i : -1)).filter((i) => i >= 0);
    const periodSteps = slots.map((i) => ordered[i]);
    const from = periodSteps.findIndex((s) => s.id === step.id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= periodSteps.length) return;
    [periodSteps[from], periodSteps[to]] = [periodSteps[to], periodSteps[from]];
    slots.forEach((slot, k) => {
      ordered[slot] = periodSteps[k];
    });
    const updates = ordered.map((s, i) => ({ id: s.id, stepOrder: i + 1, timeOfDay: s.timeOfDay }));
    const orderMap = new Map(updates.map((u) => [u.id, u.stepOrder]));

    setRoutines((prev) =>
      prev.map((r) => (r.id === active.id ? { ...r, steps: r.steps.map((s) => ({ ...s, stepOrder: orderMap.get(s.id) ?? s.stepOrder })) } : r)),
    );
    try {
      replaceActive(await api<unknown>(`/api/routines/${active.id}/steps`, jsonInit("PATCH", { updates })));
    } catch (err) {
      fail(err, "Failed to reorder steps");
      void load();
    }
  };

  const togglePeriod = async (step: Step) => {
    if (!active) return;
    const timeOfDay = step.timeOfDay === "MORNING" ? "EVENING" : "MORNING";
    try {
      replaceActive(await api<unknown>(`/api/routines/${active.id}/steps/${step.id}`, jsonInit("PATCH", { timeOfDay })));
      pushToast("success", `Moved to ${periodLabel(timeOfDay).toLowerCase()}.`);
    } catch (err) {
      fail(err, "Failed to move step");
    }
  };

  const setStepDone = (routineId: string, stepId: string, value: boolean) =>
    setRoutines((prev) =>
      prev.map((r) =>
        r.id === routineId ? { ...r, steps: r.steps.map((s) => (s.id === stepId ? { ...s, completedToday: value } : s)) } : r,
      ),
    );

  const toggleDone = async (step: Step) => {
    if (!active) return;
    const routineId = active.id;
    const previous = step.completedToday;
    setStepDone(routineId, step.id, !previous);
    try {
      await api(`/api/routines/${routineId}/complete`, jsonInit("POST", { stepId: step.id }));
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => void load(), 700);
    } catch (err) {
      setStepDone(routineId, step.id, previous);
      fail(err, "Failed to update progress");
    }
  };

  const addAllToCart = async () => {
    if (!active) return;
    setBusy(true);
    let added = 0;
    try {
      for (const step of active.steps) {
        if (step.product && (step.product.stock ?? 1) > 0) {
          await api("/api/cart", jsonInit("POST", { productId: step.productId, quantity: 1 }));
          added++;
        }
      }
      if (added) {
        window.dispatchEvent(new Event("cart-updated"));
        pushToast("success", `${added} product${added === 1 ? "" : "s"} added to your bag.`);
      } else {
        pushToast("error", "No in-stock products to add.");
      }
    } catch (err) {
      fail(err, "Failed to add products to bag");
    } finally {
      setBusy(false);
    }
  };

  const updateRoutine = async (patch: { name?: string; isArchived?: boolean }) => {
    if (!active) return;
    try {
      replaceActive(await api<unknown>(`/api/routines/${active.id}`, jsonInit("PATCH", patch)));
      if (patch.isArchived) {
        const next = routines.find((r) => r.id !== active.id && !r.isArchived);
        setActiveId(next?.id ?? null);
        pushToast("success", "Routine archived. You can restore it anytime.");
      } else if (patch.isArchived === false) {
        pushToast("success", "Routine restored.");
      }
    } catch (err) {
      fail(err, "Failed to update routine");
    }
  };

  const deleteRoutine = async () => {
    if (!active) return;
    setDeleting(true);
    try {
      await api(`/api/routines/${active.id}`, { method: "DELETE" });
      setConfirmDelete(false);
      setActiveId(null);
      await load();
      pushToast("success", "Routine deleted.");
    } catch (err) {
      fail(err, "Failed to delete routine");
    } finally {
      setDeleting(false);
    }
  };

  const focusSteps = (ids: string[]) => {
    if (!ids.length) return;
    setHighlightIds(ids);
    document.getElementById(`step-${ids[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  /* ------------------------------ early renders ----------------------------- */

  if (loading) {
    return (
      <PageShell>
        <RoutineSkeleton />
      </PageShell>
    );
  }

  if (needsSignIn) {
    return (
      <PageShell>
        <MountReveal className="mx-4 mt-16 max-w-lg rounded-[28px] border border-border bg-card p-10 text-center shadow-[var(--shadow-card-hover)] sm:mx-auto">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-status-success-bg text-primary">
            <Leaf size={26} />
          </div>
          <h1 className="font-serif text-3xl font-bold text-foreground">Keep your ritual with you</h1>
          <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Sign in to craft your morning and evening routine, track daily check-ins, and check ingredient compatibility.
          </p>
          <Button href="/sign-in?callbackUrl=/shop/routine" className="mt-7 rounded-full px-7">
            Sign in to continue <ArrowRight size={15} />
          </Button>
        </MountReveal>
      </PageShell>
    );
  }

  if (loadError && routines.length === 0) {
    return (
      <PageShell>
        <MountReveal className="mx-4 mt-16 max-w-lg rounded-[28px] border border-border bg-card p-10 text-center shadow-[var(--shadow-card-hover)] sm:mx-auto">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger-fg">
            <AlertTriangle size={24} />
          </div>
          <h1 className="font-serif text-2xl font-bold text-foreground">We couldn&apos;t load your routines</h1>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          <Button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadError("");
              void load();
            }}
            className="mt-7 rounded-full px-6"
          >
            <RotateCcw size={14} /> Try again
          </Button>
        </MountReveal>
      </PageShell>
    );
  }

  /* ------------------------------- derived (late) --------------------------- */

  const totalCount = active?.steps.length ?? 0;
  const remaining = totalCount - doneCount;
  const progress = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const streak = streakFromDays([...new Set((active?.completions ?? []).map((c) => c.day))]);
  const visibleRoutines = routines.filter((r) => showArchived || !r.isArchived || r.id === activeId);
  const hasArchived = routines.some((r) => r.isArchived);
  const allDone = totalCount > 0 && doneCount === totalCount;
  const nowPeriod = defaultPeriod();
  const concerns = splitList(active?.concerns).slice(0, 3);
  const warnings = analysis.issues.filter((i) => i.level === "warning");
  const flaggedIds = new Set(warnings.flatMap((i) => i.stepIds));
  const visibleIssues = showAllIssues ? analysis.issues : analysis.issues.slice(0, 3);
  const scoreLabel = !totalCount
    ? "No steps yet"
    : analysis.score >= 90
      ? "Harmonious"
      : analysis.score >= 80
        ? "Well balanced"
        : analysis.score >= 60
          ? "Needs tuning"
          : "Review needed";
  const titleOf = (id: string) => {
    const s = active?.steps.find((x) => x.id === id);
    return s ? (s.product?.title ?? s.titleSnapshot) : "";
  };

  const pickerCount = (p: string) => active?.steps.filter((s) => s.timeOfDay === p).length ?? 0;
  const pickerList = picker.tab === "recommended" ? recommended : browseResults;
  const hasFilter = Boolean(picker.query.trim() || picker.category);

  /* --------------------------------- render --------------------------------- */

  return (
    <PageShell>
      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 pt-7 sm:px-6 sm:pt-9">
        {/* Editorial Page Header */}
        <MountReveal y={12}>
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                <Leaf size={12} aria-hidden="true" /> Botanical Skincare Plan
              </p>
              <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[42px] lg:leading-none">
                Daily ritual
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                {active ? (
                  <>
                    <span className="font-semibold text-foreground">{greeting()}.</span>{" "}
                    {!totalCount
                      ? "Add a few formulations to begin building your morning and evening cadence."
                      : allDone
                        ? "Every step is complete for today."
                        : `${remaining} step${remaining === 1 ? "" : "s"} remaining today.`}
                  </>
                ) : (
                  "A calm morning and evening cadence built from live apothecary formulations, with daily check-ins and active ingredient checks."
                )}
              </p>
            </div>
            {active && (
              <Button
                type="button"
                onClick={() => openPicker()}
                className="hidden rounded-full px-5 sm:inline-flex"
              >
                <Plus size={15} /> Add formulation
              </Button>
            )}
          </header>
        </MountReveal>

        {!active ? (
          <>
            {/* Guided Onboarding Start */}
            <MountReveal delay={0.05} y={14}>
              <section className="relative overflow-hidden rounded-[28px] border border-border bg-card p-6 sm:p-10 shadow-[var(--shadow-card-hover)]">
                <div className="relative">
                  {routines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveId((routines.find((r) => !r.isArchived) ?? routines[0]).id)}
                      className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                    >
                      <ArrowRight size={13} className="rotate-180" /> Back to my routines
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-status-success-bg px-3 py-1 text-[11px] font-semibold text-primary">
                    <Leaf size={12} /> Craft your regimen
                  </span>
                  <h2 className="mt-4 font-serif text-2xl font-bold text-foreground sm:text-3xl">
                    Start fresh, or let us curate one
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    Your routines sync to your account across devices. Add, reorder, annotate, and check off steps anytime.
                  </p>

                  <label className="mt-7 block max-w-md">
                    <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Routine name (optional)</span>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Barrier Repair Ritual"
                      maxLength={60}
                      className="input-field-base w-full px-4 py-3 text-sm"
                    />
                  </label>

                  <div className="mt-6 grid gap-4 md:grid-cols-2">
                    <button
                      type="button"
                      disabled={creating !== null}
                      onClick={() => void createRoutine("empty")}
                      className="group rounded-2xl border border-border bg-background p-6 text-left transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xs active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                    >
                      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-status-ai-bg text-status-ai-fg">
                        {creating === "empty" ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                      </div>
                      <h3 className="font-serif text-lg font-bold text-foreground">Start from scratch</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        An open canvas. Hand-pick every cleanser, serum, and SPF for morning and night.
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        Create empty routine <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={creating !== null}
                      onClick={() => void createRoutine("template")}
                      className="group relative rounded-2xl border-[1.5px] border-primary bg-primary/5 p-6 text-left transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-primary/8 hover:shadow-xs active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                    >
                      <span className="absolute right-4 top-4 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
                        Recommended
                      </span>
                      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-primary shadow-2xs">
                        {creating === "template" ? <Loader2 size={18} className="animate-spin" /> : <FlaskConical size={18} />}
                      </div>
                      <h3 className="font-serif text-lg font-bold text-foreground">Build it for me</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        We select up to 4 matching formulations from the live catalog using your skin profile. Fully editable.
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        Generate starter routine <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            </MountReveal>

            <section className="grid gap-4 sm:grid-cols-3" aria-label="How it works">
              {[
                { t: "Curate formulations", d: "Select botanical products from the catalog for morning and evening.", icon: ShoppingBag },
                { t: "Verify compatibility", d: "Catch active ingredient conflicts before they stress your barrier.", icon: ShieldCheck },
                { t: "Track your cadence", d: "Check off steps daily and build consistency with your 7-day strip.", icon: Flame },
              ].map((item, idx) => (
                <ScrollStaggerItem key={item.t} index={idx}>
                  <div className="h-full rounded-2xl border border-border bg-card p-5">
                    <div className="mb-3 flex size-9 items-center justify-center rounded-xl bg-muted text-primary">
                      <item.icon size={16} aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-bold text-foreground">{item.t}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-text-secondary">{item.d}</p>
                  </div>
                </ScrollStaggerItem>
              ))}
            </section>
          </>
        ) : (
          <>
            {/* Routine Switcher */}
            <MountReveal delay={0.04} y={10} className="flex items-center gap-3">
              <div role="tablist" aria-label="Your routines" className="-mx-1 flex flex-1 items-center gap-2 overflow-x-auto px-1 py-1">
                {visibleRoutines.map((r) => {
                  const selected = r.id === activeId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveId(r.id)}
                      className={cn(
                        "relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
                        selected
                          ? "text-primary-foreground"
                          : "border border-border bg-card text-foreground hover:border-border-strong",
                      )}
                    >
                      {selected && (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "routine-active-tab"}
                          transition={{ duration: 0.25, ease: EXPO_EASE }}
                          className="absolute inset-0 rounded-full bg-primary shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{r.name}</span>
                      <span
                        className={cn(
                          "relative z-10 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                          selected
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {r.steps.length}
                      </span>
                      {r.isArchived ? <span className="relative z-10 text-[10px] opacity-75">· archived</span> : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(null);
                    setNewName("");
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3.5 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
                >
                  <Plus size={13} /> New routine
                </button>
              </div>
              {hasArchived && (
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  className="shrink-0 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline cursor-pointer"
                >
                  {showArchived ? "Hide archived" : "Show archived"}
                </button>
              )}
            </MountReveal>

            {/* Ritual Summary Hero */}
            <MountReveal delay={0.08} y={14}>
              <section className="relative rounded-[28px] bg-hero text-white shadow-[var(--shadow-card-hover)]">
                <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div className="min-w-0">
                    <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/65">
                      <span>Active Regimen</span>
                      {active.skinType && (
                        <>
                          <span>·</span>
                          <span>{active.skinType} Skin</span>
                        </>
                      )}
                    </div>

                    <label className="group relative block max-w-md">
                      <span className="sr-only">Routine name</span>
                      <input
                        key={active.id}
                        defaultValue={active.name}
                        maxLength={60}
                        onBlur={(e) => {
                          const value = e.target.value.trim();
                          if (value && value !== active.name) void updateRoutine({ name: value });
                          else e.target.value = active.name;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        }}
                        className="w-full min-w-0 border-b border-white/15 bg-transparent pb-1 pr-8 font-serif text-2xl font-bold text-white outline-none transition-colors placeholder:text-white/50 hover:border-white/45 focus:border-white sm:text-3xl"
                      />
                      <Pencil size={13} className="pointer-events-none absolute right-1 top-2.5 opacity-50 transition-opacity group-hover:opacity-90" aria-hidden="true" />
                    </label>

                    {concerns.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                        {concerns.map((c) => (
                          <span key={c} className="rounded-full bg-white/12 px-3 py-1 backdrop-blur-xs">{c}</span>
                        ))}
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busy || cartCost === 0}
                        onClick={() => void addAllToCart()}
                        className="inline-flex items-center gap-2 rounded-full bg-white px-4.5 py-2.5 text-xs font-bold text-[#1B3B27] shadow-xs transition-all hover:bg-[#F2ECE2] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <ShoppingBag size={14} />}
                        Add all to bag{cartCost > 0 ? ` · ${formatCurrency(cartCost)}` : ""}
                      </button>

                      <div className="relative" ref={menuRef}>
                        <button
                          type="button"
                          onClick={() => setMenuOpen((v) => !v)}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          aria-label="More routine actions"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
                        >
                          <MoreHorizontal size={16} />
                        </button>
                        <AnimatePresence>
                          {menuOpen && (
                            <motion.div
                              role="menu"
                              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
                              transition={{ duration: 0.15, ease: EXPO_EASE }}
                              className="absolute left-0 top-11 z-30 w-52 origin-top-left overflow-hidden rounded-2xl border border-border bg-card p-1.5 text-foreground shadow-[var(--shadow-overlay)]"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpen(false);
                                  void updateRoutine({ isArchived: !active.isArchived });
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-muted cursor-pointer"
                              >
                                {active.isArchived ? <RotateCcw size={14} /> : <Archive size={14} />}
                                {active.isArchived ? "Restore routine" : "Archive routine"}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuOpen(false);
                                  setConfirmDelete(true);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-status-danger-fg hover:bg-status-danger-bg cursor-pointer"
                              >
                                <Trash2 size={14} /> Delete routine
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  {/* Stats Pod */}
                  <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-white/[0.11] p-4 backdrop-blur-md sm:gap-6 sm:px-6 sm:py-5">
                    <div className="flex flex-col items-center text-center">
                      <ProgressRing value={progress} size={60} stroke={5.5}>
                        <span className="text-xs font-bold tabular-nums">{progress}%</span>
                      </ProgressRing>
                      <p className="mt-2 text-[11px] font-medium text-white/75">Today {doneCount}/{totalCount}</p>
                    </div>
                    <div className="flex flex-col items-center justify-center border-x border-white/10 px-2 text-center sm:px-4">
                      <Flame size={20} style={{ color: streak > 0 ? "#FDBA74" : "rgba(255,255,255,0.55)" }} />
                      <p className="mt-1.5 text-2xl font-bold tabular-nums leading-none">{streak}</p>
                      <p className="mt-1.5 text-[11px] font-medium text-white/75">day streak</p>
                    </div>
                    <div className="flex flex-col items-center justify-center text-center">
                      <p className="text-2xl font-bold tabular-nums leading-none" style={{ color: !totalCount || analysis.score >= 80 ? "#fff" : "#FCD34D" }}>
                        {totalCount ? analysis.score : "—"}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-white/75">balance</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-white/95">{scoreLabel}</p>
                    </div>
                  </div>
                </div>

                <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-white/12 px-6 py-3.5 sm:px-8">
                  <WeekStrip days={week} />
                  <p className="flex items-center gap-2 text-xs font-medium text-white/85">
                    {allDone ? (
                      <>
                        <CheckCircle2 size={14} className="text-emerald-300" /> All done for today. Nice work.
                      </>
                    ) : totalCount ? (
                      <>
                        <Clock size={14} /> {remaining} step{remaining === 1 ? "" : "s"} to go today
                      </>
                    ) : (
                      <>Add your first formulation to start a streak</>
                    )}
                  </p>
                </div>
              </section>
            </MountReveal>

            {/* Compact Botanical & Active Compatibility Bar */}
            <ScrollReveal>
              <section
                aria-labelledby="ingredient-check"
                className={cn(
                  "rounded-2xl border bg-card transition-colors",
                  warnings.length ? "border-status-warning-fg/35" : "border-border",
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    analysis.issues.length > 0 &&
                    setIssuesOverride({ routineId: activeRoutineId ?? "", expanded: !issuesExpanded })
                  }
                  aria-expanded={analysis.issues.length > 0 ? issuesExpanded : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5",
                    analysis.issues.length > 0 ? "cursor-pointer rounded-2xl hover:bg-muted/45" : "cursor-default",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        warnings.length
                          ? "bg-status-warning-bg text-status-warning-fg"
                          : "bg-status-success-bg text-primary",
                      )}
                    >
                      {warnings.length ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 id="ingredient-check" className="text-sm font-bold text-foreground">
                          Ingredient compatibility
                        </h2>
                        {totalCount >= 2 && analysis.issues.length === 0 && (
                          <span className="rounded-full bg-status-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-status-success-fg">
                            All clear
                          </span>
                        )}
                        {warnings.length > 0 && (
                          <span className="rounded-full bg-status-warning-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-status-warning-fg">
                            {warnings.length} alert{warnings.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {totalCount < 2
                          ? "Add two or more products to automatically check active ingredient interactions."
                          : analysis.issues.length === 0
                            ? "No conflicting actives detected across your morning and evening steps."
                            : `${analysis.issues.length} note${analysis.issues.length === 1 ? "" : "s"} found — click to ${issuesExpanded ? "collapse" : "review"}.`}
                      </p>
                    </div>
                  </div>
                  {analysis.issues.length > 0 && (
                    <ChevronDown
                      size={16}
                      className={cn("shrink-0 text-muted-foreground transition-transform duration-200", issuesExpanded && "rotate-180")}
                    />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {issuesExpanded && analysis.issues.length > 0 && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.24, ease: EXPO_EASE }}
                      className="overflow-hidden border-t border-border"
                    >
                      <div className="px-4 pb-4 pt-3 sm:px-5">
                        <ul className="space-y-2">
                          {visibleIssues.map((issue, i) => {
                            const warn = issue.level === "warning";
                            return (
                              <li
                                key={i}
                                className={cn(
                                  "rounded-xl border p-3",
                                  warn
                                    ? "border-status-warning-fg/25 bg-status-warning-bg text-status-warning-fg"
                                    : "border-border bg-muted/60 text-foreground",
                                )}
                              >
                                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                                  {warn ? <AlertTriangle size={14} className="mt-0.5 shrink-0" /> : <Info size={14} className="mt-0.5 shrink-0 text-primary" />}
                                  <span>{issue.message}</span>
                                </div>
                                {issue.stepIds.length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
                                    {issue.stepIds.map((id) => (
                                      <button
                                        key={id}
                                        type="button"
                                        onClick={() => focusSteps(issue.stepIds)}
                                        className="max-w-[200px] truncate rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 cursor-pointer"
                                        title="Highlight in routine"
                                      >
                                        {titleOf(id) || "Product"}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        {analysis.issues.length > 3 && (
                          <button
                            type="button"
                            onClick={() => setShowAllIssues((v) => !v)}
                            className="mt-3 text-xs font-semibold text-primary hover:underline cursor-pointer"
                          >
                            {showAllIssues ? "Show fewer" : `Show ${analysis.issues.length - 3} more`}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </ScrollReveal>

            {/* Morning & Evening Ritual Columns */}
            <div className="grid gap-6 lg:grid-cols-2">
              {TIME_OF_DAY.map((period, colIdx) => {
                const steps = active.steps.filter((s) => s.timeOfDay === period).sort((a, b) => a.stepOrder - b.stepOrder);
                const periodDone = steps.filter((s) => s.completedToday).length;
                const complete = steps.length > 0 && periodDone === steps.length;
                const isMorning = period === "MORNING";
                return (
                  <ScrollStaggerItem key={period} index={colIdx}>
                    <section
                      aria-label={`${periodLabel(period)} routine`}
                      className="flex h-full flex-col rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-[0_2px_10px_-4px_rgba(23,27,24,0.05)]"
                    >
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
                              isMorning
                                ? "bg-status-warning-bg text-status-warning-fg"
                                : "bg-status-ai-bg text-status-ai-fg",
                            )}
                          >
                            {isMorning ? <Sun size={18} /> : <Moon size={18} />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h2 className="font-serif text-xl font-bold text-foreground">{periodLabel(period)}</h2>
                              {period === nowPeriod && !complete && (
                                <span className="rounded-full bg-status-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-status-success-fg">
                                  Current
                                </span>
                              )}
                              {complete && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-status-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-status-success-fg">
                                  <Check size={10} strokeWidth={3} /> Complete
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {steps.length ? `${periodDone} of ${steps.length} steps checked` : "No steps scheduled"}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openPicker(period)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary px-3.5 py-2 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-[0.97] cursor-pointer"
                        >
                          <Plus size={14} /> Add
                        </button>
                      </div>

                      {steps.length > 0 && (
                        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <motion.div
                            className={cn(
                              "h-full rounded-full",
                              complete ? "bg-primary" : isMorning ? "bg-warm-gold" : "bg-accent",
                            )}
                            initial={false}
                            animate={{ width: `${(periodDone / steps.length) * 100}%` }}
                            transition={{ duration: 0.45, ease: EXPO_EASE }}
                          />
                        </div>
                      )}

                      {steps.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => openPicker(period)}
                          className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong px-6 py-12 text-center text-muted-foreground transition-colors hover:border-primary/45 hover:bg-muted/45 cursor-pointer"
                        >
                          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted text-primary">
                            <Plus size={18} />
                          </span>
                          <span className="block text-sm font-semibold text-foreground">
                            Add your first {periodLabel(period).toLowerCase()} step
                          </span>
                          <span className="mt-1 block text-xs">
                            {isMorning ? "Cleanser, vitamin C, moisturiser, or SPF." : "Double cleanse, treatment serum, or night cream."}
                          </span>
                        </button>
                      ) : (
                        <ol className="flex flex-col gap-3">
                          <AnimatePresence initial={false}>
                            {steps.map((step, index) => {
                              const done = step.completedToday;
                              const title = step.product?.title ?? step.titleSnapshot;
                              const image = step.product?.image ?? step.imageSnapshot;
                              const price = step.product ? effectivePrice(step.product) : step.priceSnapshot;
                              const outOfStock = step.product ? (step.product.stock ?? 1) === 0 : false;
                              const confirming = confirmRemoveId === step.id;
                              const flagged = flaggedIds.has(step.id);
                              const highlighted = highlightIds.includes(step.id);
                              return (
                                <motion.li
                                  id={`step-${step.id}`}
                                  key={step.id}
                                  layout={!prefersReduced}
                                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                                  transition={{ duration: 0.24, ease: EXPO_EASE }}
                                  className={cn(
                                    "rt-step group relative flex items-start gap-3 rounded-2xl border p-3.5 transition-colors",
                                    done && "rt-done bg-primary/[0.06] border-primary/25",
                                    !done && "bg-background border-border",
                                    flagged && "border-status-warning-fg/40",
                                    highlighted && "rt-flash",
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={() => void toggleDone(step)}
                                    aria-pressed={done}
                                    aria-label={`${done ? "Mark as not done" : "Mark as done"}: ${title}`}
                                    className={cn(
                                      "relative z-10 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors active:scale-[0.95] cursor-pointer",
                                      done
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border-strong bg-card text-muted-foreground hover:border-primary/60",
                                    )}
                                  >
                                    {done ? <Check size={14} strokeWidth={3} /> : index + 1}
                                  </button>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-3">
                                      {image ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          src={image}
                                          alt=""
                                          className={cn(
                                            "h-12 w-12 shrink-0 rounded-xl border border-border object-cover transition-opacity",
                                            done && "opacity-65",
                                          )}
                                          loading="lazy"
                                        />
                                      ) : (
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary">
                                          <Leaf size={16} />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        {step.product ? (
                                          <Link
                                            href={`/shop/${step.product.slug}`}
                                            className={cn(
                                              "block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline",
                                              done && "line-through decoration-primary/40 opacity-75",
                                            )}
                                          >
                                            {title}
                                          </Link>
                                        ) : (
                                          <p className="truncate text-sm font-semibold text-foreground">{title}</p>
                                        )}
                                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
                                          <span>{step.product?.category ?? "Formulation"}</span>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(price)}</span>
                                          {step.product && effectivePrice(step.product) < step.product.price && (
                                            <s className="opacity-70 tabular-nums">{formatCurrency(step.product.price)}</s>
                                          )}
                                          {outOfStock && <span className="font-semibold text-status-danger-fg">Out of stock</span>}
                                          {!step.product && <span className="font-semibold text-status-danger-fg">Unavailable</span>}
                                          {flagged && (
                                            <span className="inline-flex items-center gap-1 font-semibold text-status-warning-fg">
                                              <AlertTriangle size={11} /> Check actives
                                            </span>
                                          )}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                      <label className="relative min-w-[140px] flex-1">
                                        <span className="sr-only">Note for {title}</span>
                                        <StickyNote size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground opacity-65" aria-hidden="true" />
                                        <input
                                          key={`${step.id}:${step.notes ?? ""}`}
                                          defaultValue={step.notes ?? ""}
                                          placeholder="Add usage note…"
                                          maxLength={200}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                                          }}
                                          onBlur={(e) => {
                                            const value = e.target.value.trim();
                                            if (value === (step.notes ?? "")) return;
                                            void api(`/api/routines/${active.id}/steps/${step.id}`, jsonInit("PATCH", { notes: value }))
                                              .then((r) => replaceActive(r))
                                              .catch((err) => fail(err, "Couldn't save note"));
                                          }}
                                          className="rt-note w-full rounded-lg py-1.5 pl-7 pr-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground"
                                        />
                                      </label>

                                      <div className={cn("ml-auto flex items-center gap-1 transition-opacity", confirming ? "opacity-100" : "sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100")}>
                                        {confirming ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmRemoveId(null)}
                                              className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted cursor-pointer"
                                            >
                                              Keep
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => void removeStep(step)}
                                              className="rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110 cursor-pointer"
                                            >
                                              Remove
                                            </button>
                                          </>
                                        ) : (
                                          <>
                                            <button
                                              type="button"
                                              disabled={index === 0}
                                              onClick={() => void moveStep(step, -1)}
                                              title="Move earlier"
                                              aria-label={`Move ${title} earlier`}
                                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground disabled:opacity-30 cursor-pointer"
                                            >
                                              <ArrowUp size={12} />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={index === steps.length - 1}
                                              onClick={() => void moveStep(step, 1)}
                                              title="Move later"
                                              aria-label={`Move ${title} later`}
                                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground disabled:opacity-30 cursor-pointer"
                                            >
                                              <ArrowDown size={12} />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => void togglePeriod(step)}
                                              title={isMorning ? "Move to evening" : "Move to morning"}
                                              aria-label={isMorning ? `Move ${title} to evening` : `Move ${title} to morning`}
                                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground cursor-pointer"
                                            >
                                              {isMorning ? <Moon size={12} /> : <Sun size={12} />}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmRemoveId(step.id)}
                                              title="Remove step"
                                              aria-label={`Remove ${title}`}
                                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-status-danger-bg text-status-danger-fg transition-colors hover:brightness-95 cursor-pointer"
                                            >
                                              <Trash2 size={12} />
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </motion.li>
                              );
                            })}
                          </AnimatePresence>
                        </ol>
                      )}
                    </section>
                  </ScrollStaggerItem>
                );
              })}
            </div>

            <p className="flex items-center gap-2 pb-2 text-xs text-muted-foreground">
              <Clock size={13} /> Check off steps each day to keep your streak. Your progress syncs automatically to your account.
            </p>
          </>
        )}
      </main>

      {/* Mobile quick-add */}
      {active && !picker.open && (
        <button
          type="button"
          onClick={() => openPicker()}
          aria-label="Add a step"
          className="fixed bottom-5 right-5 z-40 flex h-13 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-overlay)] transition-transform active:scale-[0.97] sm:hidden cursor-pointer"
        >
          <Plus size={18} /> Add step
        </button>
      )}

      {/* Product picker sheet */}
      <AnimatePresence>
        {picker.open && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.18, ease: EXPO_EASE }}
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
          >
            <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={closePicker} aria-hidden="true" />
            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="picker-title"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.24, ease: EXPO_EASE }}
              className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[28px] border border-border bg-card text-foreground shadow-[var(--shadow-overlay)] sm:max-h-[84vh] sm:max-w-2xl sm:rounded-[28px]"
            >
              <div className="border-b border-border p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 id="picker-title" className="font-serif text-xl font-bold text-foreground">
                      Add a formulation
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Select morning or evening, then add products to your ritual.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closePicker}
                    aria-label="Close"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground hover:bg-border cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
                  {TIME_OF_DAY.map((period) => {
                    const selected = picker.time === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setPicker((p) => ({ ...p, time: period }))}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all cursor-pointer",
                          selected
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {period === "MORNING" ? (
                          <Sun size={14} className={selected ? "text-warm-gold" : undefined} />
                        ) : (
                          <Moon size={14} className={selected ? "text-accent" : undefined} />
                        )}
                        {periodLabel(period)}
                        <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums text-muted-foreground">
                          {pickerCount(period)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-b border-border px-5 pb-4 pt-4 sm:px-6">
                <div className="flex items-center gap-2 rounded-xl border border-border-strong bg-background px-3.5 py-2.5 focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-ghost)]">
                  <Search size={16} className="text-muted-foreground" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    value={picker.query}
                    onChange={(e) => setPicker((p) => ({ ...p, query: e.target.value, tab: "browse" }))}
                    placeholder="Search formulations, ingredients, or skin concerns…"
                    aria-label="Search products"
                    className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />
                  {picker.query && (
                    <button
                      type="button"
                      onClick={() => setPicker((p) => ({ ...p, query: "" }))}
                      aria-label="Clear search"
                      className="rounded-full p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div role="tablist" aria-label="Product source" className="mt-3 flex items-center gap-2">
                  {([
                    { id: "browse", label: "Browse catalog", icon: Search },
                    { id: "recommended", label: "For your skin", icon: ConsultIcon },
                  ] as const).map((t) => {
                    const selected = picker.tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setPicker((p) => ({ ...p, tab: t.id }))}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                          selected
                            ? "bg-primary text-primary-foreground"
                            : "border border-border bg-transparent text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <t.icon className="size-3" /> {t.label}
                      </button>
                    );
                  })}
                </div>

                {picker.tab === "browse" && categories.length > 0 && (
                  <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Filter by category">
                    {categories.map((cat) => {
                      const selected = picker.category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setPicker((p) => ({ ...p, category: selected ? null : cat }))}
                          className={cn(
                            "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer",
                            selected
                              ? "border-primary bg-status-success-bg text-primary"
                              : "border-transparent bg-muted text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div role="tabpanel" className="flex-1 overflow-y-auto p-5 sm:p-6">
                {picker.tab === "recommended" ? (
                  suggestionsLoading ? (
                    <div className="space-y-2.5" aria-busy="true">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="skeleton h-[84px] rounded-2xl" />
                      ))}
                    </div>
                  ) : recommended.length === 0 ? (
                    <div className="py-10 text-center">
                      <ConsultIcon className="mx-auto mb-3 size-6 text-muted-foreground" />
                      <p className="text-sm font-semibold text-foreground">No suggestions right now</p>
                      <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                        Try browsing the full catalog instead.
                      </p>
                      <button
                        type="button"
                        onClick={() => setPicker((p) => ({ ...p, tab: "browse" }))}
                        className="mt-4 rounded-full bg-status-success-bg px-4 py-2 text-xs font-semibold text-primary cursor-pointer"
                      >
                        Browse all formulations
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="mb-3 text-xs text-muted-foreground">
                        Ranked using your saved skin type and concerns.
                      </p>
                      <ul className="space-y-2.5">
                        {recommended.map((product, i) => (
                          <ProductRow
                            key={product.id}
                            product={product}
                            featured={i === 0}
                            adding={addingId === product.id}
                            locked={busy}
                            onAdd={() => void addStep(product)}
                          />
                        ))}
                      </ul>
                    </>
                  )
                ) : catalog.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    The catalog isn&apos;t available right now. Please try again shortly.
                  </p>
                ) : pickerList.length === 0 ? (
                  <div className="py-10 text-center">
                    <Search size={22} className="mx-auto mb-3 text-muted-foreground" />
                    <p className="text-sm font-semibold text-foreground">
                      {hasFilter ? "No formulations match" : "Everything is already in your routine"}
                    </p>
                    {hasFilter && (
                      <button
                        type="button"
                        onClick={() => setPicker((p) => ({ ...p, query: "", category: null }))}
                        className="mt-4 rounded-full bg-status-success-bg px-4 py-2 text-xs font-semibold text-primary cursor-pointer"
                      >
                        Clear search and filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="mb-3 text-xs text-muted-foreground">
                      {hasFilter ? `${pickerList.length} result${pickerList.length === 1 ? "" : "s"}` : "Curated in the catalog"}
                    </p>
                    <ul className="space-y-2.5">
                      {pickerList.map((product) => (
                        <ProductRow
                          key={product.id}
                          product={product}
                          adding={addingId === product.id}
                          locked={busy}
                          onAdd={() => void addStep(product)}
                        />
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border bg-background p-4 sm:px-6">
                <p className="text-xs text-muted-foreground">
                  {addedCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                      <CheckCircle2 size={14} /> {addedCount} added to {periodLabel(picker.time).toLowerCase()}
                    </span>
                  ) : (
                    `Adding to your ${periodLabel(picker.time).toLowerCase()} ritual`
                  )}
                </p>
                <Button type="button" size="sm" onClick={closePicker} className="rounded-full px-5">
                  Done
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmDelete && active && (
          <ConfirmDialog
            title={`Delete "${active.name}"?`}
            body="This removes the routine and its check-in history. This action cannot be undone."
            confirmLabel="Delete routine"
            busy={deleting}
            onConfirm={() => void deleteRoutine()}
            onCancel={() => setConfirmDelete(false)}
          />
        )}
      </AnimatePresence>

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </PageShell>
  );
}
