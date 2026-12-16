"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowDown,
  Check,
  ChevronDown,
  Copy,
  ImagePlus,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { ConsultIcon } from "@/components/icons/consult-icon";
import { StoreNavbar } from "@/components/store-navbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_CHAT_API_BASE ?? "/api/chat";
const SESSIONS_API_BASE = "/api/chat/sessions";
const MAX_UPLOAD_IMAGES = 3;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

type Role = "user" | "assistant";

type UploadedImage = {
  file: File;
  preview: string;
  base64: string;
  mimeType: string;
};

type Message = {
  role: Role;
  content: string;
  reasoning: string;
  streaming: boolean;
  reasoningActive: boolean;
  thinkingStartedAt: number | null;
  thinkingEndedAt: number | null;
  images?: UploadedImage[];
};

type SessionSummary = {
  id: string;
  title: string;
  preview: string;
  last_update_time: number;
};

function parseSSE(buffer: string): { events: Array<Record<string, unknown>>; rest: string } {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  const events: Array<Record<string, unknown>> = [];
  for (const part of parts) {
    const line = part.split("\n").find((l) => l.startsWith("data:"));
    if (!line) continue;
    const json = line.slice(5).trim();
    if (!json) continue;
    try {
      events.push(JSON.parse(json) as Record<string, unknown>);
    } catch {
      /* ignore malformed SSE frame */
    }
  }
  return { events, rest };
}

function formatRelativeTime(ts: number): string {
  if (!ts) return "";
  const diff = Date.now() - ts * 1000;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

function MessageLoading({ className = "text-accent" }: { className?: string }) {
  const uid = useId();
  const idA = `spinnerA-${uid}`;
  const idB = `spinnerB-${uid}`;

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
    >
      <circle cx="4" cy="12" r="2" fill="currentColor">
        <animate
          id={idA}
          begin={`0;${idB}.end+0.25s`}
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
      <circle cx="12" cy="12" r="2" fill="currentColor">
        <animate
          begin={`${idA}.begin+0.1s`}
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
      <circle cx="20" cy="12" r="2" fill="currentColor">
        <animate
          id={idB}
          begin={`${idA}.begin+0.2s`}
          attributeName="cy"
          calcMode="spline"
          dur="0.6s"
          values="12;6;12"
          keySplines=".33,.66,.66,1;.33,0,.66,.33"
        />
      </circle>
    </svg>
  );
}

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/60">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2 font-mono text-xs text-text-secondary">
        <span className="uppercase tracking-wider">{language || "notes"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-primary" aria-hidden="true" />
              <span className="text-primary">Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Markdown({ content }: { content: string }) {
  if (!content) return null;
  return (
    <div className="space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          a: ({ children, href }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-4 hover:text-primary-deep"
            >
              {children}
            </a>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          del: ({ children }) => <del className="opacity-65">{children}</del>,
          ul: ({ children }) => (
            <ul className="ml-5 list-disc space-y-1.5 text-foreground">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="ml-5 list-decimal space-y-1.5 text-foreground">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="pl-1 text-sm leading-relaxed text-text-secondary">
              {children}
            </li>
          ),
          h1: ({ children }) => (
            <h2 className="text-base font-bold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="text-sm font-bold tracking-tight text-foreground">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-sm font-semibold text-foreground">{children}</h4>
          ),
          h4: ({ children }) => (
            <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              {children}
            </h4>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-xl border border-accent/25 bg-status-ai-bg/45 px-4 py-2.5 text-sm italic text-text-secondary">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-border" />,
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-muted">{children}</thead>,
          th: ({ children }) => (
            <th className="border-b border-border px-3 py-2 text-left font-semibold text-primary">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-t border-border-light px-3 py-2 text-text-secondary">
              {children}
            </td>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const text = String(children).replace(/\n$/, "");
            const match = /language-(\w+)/.exec(className || "");
            const isBlock = Boolean(match) || text.includes("\n");
            if (!isBlock) {
              return (
                <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-primary">
                  {children}
                </code>
              );
            }
            return <CodeBlock code={text} language={match?.[1]} />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function ThinkingBlock({
  text,
  active,
  elapsedMs,
}: {
  text: string;
  active: boolean;
  elapsedMs: number;
}) {
  const [open, setOpen] = useState(active);
  const userSetRef = useRef(false);
  const wasActiveRef = useRef(active);
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (userSetRef.current) {
      wasActiveRef.current = active;
      return;
    }
    if (active) {
      setOpen(true);
    } else if (wasActiveRef.current && !active) {
      const t = setTimeout(() => setOpen(false), 500);
      wasActiveRef.current = active;
      return () => clearTimeout(t);
    }
    wasActiveRef.current = active;
  }, [active]);

  useEffect(() => {
    if (active && open && scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
    }
  }, [text, active, open]);

  if (!text) return null;
  const seconds = Math.max(1, Math.round(elapsedMs / 1000));

  return (
    <div className="relative pl-6">
      <div className="absolute bottom-0 left-[7px] top-5 w-px bg-border" aria-hidden="true" />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          userSetRef.current = true;
          setOpen((o) => !o);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg py-0.5 font-mono text-xs font-medium text-status-ai-fg hover:underline cursor-pointer"
      >
        <span
          className="absolute left-0 top-1.5 flex size-3.5 items-center justify-center rounded-full bg-status-ai-bg text-status-ai-fg"
          aria-hidden="true"
        >
          <span className="size-1.5 rounded-full bg-accent" />
        </span>
        <span>{active ? "Analyzing ingredients & skin context" : `Analyzed for ${seconds}s`}</span>
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
        {active && !open && <MessageLoading className="h-4 w-5 text-accent" />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            className="overflow-hidden"
          >
            <div
              ref={scrollBoxRef}
              className="mt-2 max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-border-light bg-muted/40 p-3 text-xs leading-relaxed text-text-secondary"
            >
              <Markdown content={text} />
              {active && (
                <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-accent" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AssistantMessage({
  content,
  reasoning,
  streaming,
  reasoningActive,
  elapsedMs,
  onCopy,
  copied,
}: {
  content: string;
  reasoning: string;
  streaming: boolean;
  reasoningActive: boolean;
  elapsedMs: number;
  onCopy: () => void;
  copied: boolean;
}) {
  const showWeaving = streaming && !content && !reasoningActive;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
      className="w-full space-y-3"
    >
      <ThinkingBlock
        text={reasoning}
        active={reasoningActive}
        elapsedMs={elapsedMs}
      />

      <div className="relative pl-6">
        {streaming && (
          <div className="absolute bottom-0 left-[7px] top-5 w-px bg-border" aria-hidden="true" />
        )}
        <div
          className="absolute left-0 top-1 flex size-3.5 items-center justify-center rounded-full bg-status-ai-bg"
          aria-hidden="true"
        >
          <span className="size-1.5 rounded-full bg-accent" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-status-ai-fg">
            Lucent AI Advisor
          </span>

          {!streaming && content && (
            <button
              type="button"
              onClick={onCopy}
              aria-label={copied ? "Copied reply" : "Copy assistant reply"}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-text-muted hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-primary" aria-hidden="true" />
                  <span className="text-primary">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="mt-1.5 text-sm leading-relaxed text-foreground">
          {showWeaving ? (
            <div className="inline-flex items-center gap-2 text-xs text-text-secondary">
              <MessageLoading className="h-4 w-5 text-accent" />
              <span>Preparing personalized skincare guidance…</span>
            </div>
          ) : content ? (
            <Markdown content={content} />
          ) : null}
          {streaming && content && (
            <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-primary" />
          )}
        </div>
      </div>
    </motion.div>
  );
}

function UserMessage({
  content,
  images,
}: {
  content: string;
  images?: UploadedImage[];
}) {
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
        className="flex w-full justify-end pl-6 sm:pl-14"
      >
        <div className="flex max-w-full flex-col items-end gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            You
          </span>

          {images && images.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setExpandedImage(img.preview)}
                  aria-label={`View uploaded skin photo ${idx + 1} full size`}
                  className="overflow-hidden rounded-xl border border-border bg-muted transition-transform hover:scale-[1.02] cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.preview}
                    alt={`Uploaded skin photo ${idx + 1}`}
                    className="size-20 object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="max-w-full whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
            {content}
          </div>
        </div>
      </motion.div>

      <Dialog
        open={Boolean(expandedImage)}
        onClose={() => setExpandedImage(null)}
        title="Uploaded Image Preview"
        maxWidthClass="max-w-2xl"
      >
        {expandedImage && (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImage}
              alt="Full size uploaded skin photo"
              className="max-h-[70dvh] w-auto rounded-xl object-contain"
            />
          </div>
        )}
      </Dialog>
    </>
  );
}

const SUGGESTIONS = [
  "Build a gentle morning and evening routine for sensitive skin",
  "Check for conflicts between niacinamide, vitamin C, and retinoids",
  "Recommend hydrating serums for dehydration without clogging pores",
];

export default function ChatPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { data: session, isPending } = authClient.useSession();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const pinnedRef = useRef(true);
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const prompt = url.searchParams.get("prompt")?.trim();
    if (!prompt) return;
    url.searchParams.delete("prompt");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    const frame = requestAnimationFrame(() => setInput(prompt.slice(0, 2000)));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
      pinnedRef.current = isAtBottom;
      setShowScrollBottom((prev) => (prev === !isAtBottom ? prev : !isAtBottom));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const scrollEl = scrollRef.current;
    const contentEl = contentRef.current;
    if (!scrollEl || !contentEl) return;
    const ro = new ResizeObserver(() => {
      if (pinnedRef.current) scrollEl.scrollTop = scrollEl.scrollHeight;
    });
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
    }
  }, [input]);

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/sign-in?callbackUrl=/chat");
    }
  }, [session, isPending, router]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    requestAnimationFrame(() => drawerCloseRef.current?.focus());
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const refreshSessions = useCallback(async () => {
    try {
      const res = await fetch(SESSIONS_API_BASE, { method: "GET" });
      if (!res.ok) return;
      const data = await res.json();
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
    } catch {
      /* ignore transient fetch failure */
    }
  }, []);

  useEffect(() => {
    if (session) void refreshSessions();
  }, [session, refreshSessions]);

  const newChat = useCallback(() => {
    sessionIdRef.current = null;
    setActiveSessionId(null);
    setMessages([]);
    setUploadedImages([]);
    setSidebarOpen(false);
  }, []);

  const selectSession = useCallback(
    async (id: string) => {
      if (busy) return;
      setSidebarOpen(false);
      if (id === activeSessionId && sessionIdRef.current === id) return;

      setLoadingHistory(true);
      try {
        const res = await fetch(`${SESSIONS_API_BASE}/${encodeURIComponent(id)}`, {
          method: "GET",
        });
        if (!res.ok) throw new Error("Failed to load conversation.");
        const data = await res.json();
        const msgs: Message[] = (data.messages ?? []).map(
          (m: { role: Role; content?: string; reasoning?: string }) => ({
            role: m.role,
            content: m.content ?? "",
            reasoning: m.reasoning ?? "",
            streaming: false,
            reasoningActive: false,
            thinkingStartedAt: null,
            thinkingEndedAt: null,
          }),
        );
        sessionIdRef.current = id;
        setActiveSessionId(id);
        setMessages(msgs);
        setUploadedImages([]);
        pinnedRef.current = true;
        requestAnimationFrame(() => {
          const el = scrollRef.current;
          if (el) el.scrollTop = el.scrollHeight;
        });
      } catch {
        toast({
          tone: "error",
          title: "Could not open conversation",
          description: "Please try again.",
        });
      } finally {
        setLoadingHistory(false);
      }
    },
    [busy, activeSessionId, toast],
  );

  const deleteSession = useCallback(
    async (id: string, title: string) => {
      try {
        const res = await fetch(`${SESSIONS_API_BASE}/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Delete failed");
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (sessionIdRef.current === id) newChat();
        toast({ tone: "info", title: `Deleted "${title}"` });
      } catch {
        toast({
          tone: "error",
          title: "Could not delete conversation",
          description: "Please try again.",
        });
      }
    },
    [newChat, toast],
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;

      const remaining = MAX_UPLOAD_IMAGES - uploadedImages.length;
      if (remaining <= 0) {
        toast({
          tone: "info",
          title: `Maximum ${MAX_UPLOAD_IMAGES} images allowed per message`,
        });
        return;
      }

      const selected = Array.from(files);
      if (selected.length > remaining) {
        toast({
          tone: "info",
          title: `Only ${remaining} more ${remaining === 1 ? "image" : "images"} attached`,
          description: `Up to ${MAX_UPLOAD_IMAGES} photos can be sent at once.`,
        });
      }

      const validFiles: File[] = [];
      for (const file of selected.slice(0, remaining)) {
        if (!file.type.startsWith("image/")) {
          toast({
            tone: "error",
            title: "Unsupported file type",
            description: `"${file.name}" is not an image file.`,
          });
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          toast({
            tone: "error",
            title: "Image too large",
            description: `"${file.name}" exceeds the 5 MB limit.`,
          });
          continue;
        }
        validFiles.push(file);
      }

      const newImages: UploadedImage[] = [];
      for (const file of validFiles) {
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = String(reader.result ?? "");
            resolve(result.split(",")[1] ?? "");
          };
          reader.readAsDataURL(file);
        });

        newImages.push({
          file,
          preview: URL.createObjectURL(file),
          base64,
          mimeType: file.type,
        });
      }

      if (newImages.length > 0) {
        setUploadedImages((prev) => [...prev, ...newImages]);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [uploadedImages.length, toast],
  );

  const removeImage = useCallback((index: number) => {
    setUploadedImages((prev) => {
      const next = [...prev];
      const removed = next[index];
      if (removed) URL.revokeObjectURL(removed.preview);
      next.splice(index, 1);
      return next;
    });
  }, []);

  const send = useCallback(async () => {
    const text = input.trim();
    if ((!text && uploadedImages.length === 0) || busy) return;

    if (!session) {
      router.replace("/sign-in?callbackUrl=/chat");
      return;
    }

    const imagesToSend =
      uploadedImages.length > 0
        ? uploadedImages.map((img) => ({
            mime_type: img.mimeType,
            data: img.base64,
          }))
        : undefined;

    const blank = {
      reasoning: "",
      streaming: false,
      reasoningActive: false,
      thinkingStartedAt: null,
      thinkingEndedAt: null,
    } as const;

    const next: Message[] = [
      ...messages,
      {
        role: "user",
        content: text || "(Uploaded skin photos)",
        ...blank,
        images: uploadedImages.length > 0 ? [...uploadedImages] : undefined,
      },
      { role: "assistant", content: "", ...blank, streaming: true },
    ];

    setMessages(next);
    setInput("");
    setUploadedImages([]);
    setBusy(true);
    setLiveStatus("Lucent AI Advisor is analyzing your message.");

    pinnedRef.current = true;
    setShowScrollBottom(false);
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });

    const idx = next.length - 1;
    const wasNewSession = sessionIdRef.current == null;

    try {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionIdRef.current,
          message: text || "Please analyze these skin photos and suggest suitable guidance.",
          images: imagesToSend,
        }),
      });
      if (!res.ok) {
        let detail = `Request failed (${res.status})`;
        try {
          const data = await res.json();
          if (data?.error) detail = data.error;
        } catch {
          /* ignore non-JSON body */
        }
        throw new Error(detail);
      }
      if (!res.body) throw new Error("No response stream available.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSSE(buffer);
        buffer = rest;

        for (const ev of events) {
          if (ev.type === "session" && typeof ev.session_id === "string") {
            sessionIdRef.current = ev.session_id;
            setActiveSessionId(ev.session_id);
          } else if (ev.type === "reasoning" && typeof ev.text === "string") {
            const chunkText = ev.text;
            setMessages((prev) =>
              prev.map((m, i) =>
                i === idx
                  ? {
                      ...m,
                      reasoning: m.reasoning + chunkText,
                      reasoningActive: true,
                      thinkingStartedAt: m.thinkingStartedAt ?? Date.now(),
                    }
                  : m,
              ),
            );
          } else if (ev.type === "answer" && typeof ev.text === "string") {
            const chunkText = ev.text;
            setMessages((prev) =>
              prev.map((m, i) => {
                if (i !== idx) return m;
                const closingThinking = m.reasoningActive;
                return {
                  ...m,
                  content: m.content + chunkText,
                  reasoningActive: false,
                  thinkingEndedAt: closingThinking
                    ? Date.now()
                    : m.thinkingEndedAt,
                };
              }),
            );
          } else if (ev.type === "error" && typeof ev.text === "string") {
            const errText = ev.text;
            setMessages((prev) =>
              prev.map((m, i) =>
                i === idx ? { ...m, content: m.content || errText } : m,
              ),
            );
          }
        }
      }

      setLiveStatus("Lucent AI Advisor response complete.");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "The connection was interrupted. Please try again.";
      setMessages((prev) =>
        prev.map((m, i) =>
          i === idx ? { ...m, content: m.content || message } : m,
        ),
      );
      setLiveStatus("AI Advisor response encountered an error.");
    } finally {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === idx
            ? {
                ...m,
                streaming: false,
                reasoningActive: false,
                thinkingEndedAt:
                  m.thinkingEndedAt ?? (m.thinkingStartedAt ? Date.now() : null),
              }
            : m,
        ),
      );
      setBusy(false);
      if (wasNewSession) void refreshSessions();
    }
  }, [input, busy, messages, uploadedImages, session, router, refreshSessions]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const copyMessage = (i: number, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedIdx(i);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const jumpToBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    pinnedRef.current = true;
    setShowScrollBottom(false);
  };

  const renderSidebarBody = () => (
    <>
      <div className="p-3 border-b border-border-light">
        <Button type="button" onClick={newChat} className="w-full" size="sm">
          <Plus className="size-4" aria-hidden="true" />
          New Consultation
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <p className="px-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
          Past Consultations
        </p>

        {sessions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <MessageSquare className="size-5 text-text-muted" aria-hidden="true" />
            <p className="text-xs text-text-secondary">
              No saved consultations yet.
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {sessions.map((s) => {
              const active = activeSessionId === s.id;
              return (
                <li
                  key={s.id}
                  className={cn(
                    "flex items-center gap-1 rounded-xl border transition-colors",
                    active
                      ? "border-primary/25 bg-primary/5"
                      : "border-transparent hover:bg-muted/70",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => void selectSession(s.id)}
                    aria-current={active ? "true" : undefined}
                    className="min-w-0 flex-1 px-3 py-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        "block truncate text-xs font-semibold",
                        active ? "text-primary-deep" : "text-foreground",
                      )}
                    >
                      {s.title}
                    </span>
                    {s.preview && (
                      <span className="mt-0.5 block truncate text-xs text-text-secondary">
                        {s.preview}
                      </span>
                    )}
                    <span className="mt-1 block text-[11px] text-text-muted">
                      {formatRelativeTime(s.last_update_time)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteSession(s.id, s.title)}
                    aria-label={`Delete consultation ${s.title}`}
                    className="mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-status-danger-bg hover:text-status-danger-fg transition-colors cursor-pointer"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      <StoreNavbar />

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      {isPending && (
        <div className="flex flex-1 items-center justify-center">
          <Spinner label="Verifying your session" size="lg" />
        </div>
      )}

      {!isPending && session && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop Session History Sidebar */}
          {!historyCollapsed && (
            <aside
              aria-label="Consultation history"
              className="hidden md:flex md:w-72 md:shrink-0 md:flex-col border-r border-border bg-card"
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  History
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryCollapsed(true)}
                  aria-label="Collapse consultation history"
                  className="flex size-8 items-center justify-center rounded-lg text-text-secondary hover:bg-muted cursor-pointer"
                >
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                </button>
              </div>
              {renderSidebarBody()}
            </aside>
          )}

          {/* Mobile Drawer — mounted only when open so closed controls cannot steal focus */}
          {sidebarOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Consultation history"
              className="fixed inset-0 z-50 flex md:hidden animate-fade-in"
            >
              <div
                className="fixed inset-0 bg-foreground/45 backdrop-blur-xs"
                onClick={() => {
                  setSidebarOpen(false);
                  mobileToggleRef.current?.focus();
                }}
                aria-hidden="true"
              />
              <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Consultations
                  </span>
                  <button
                    ref={drawerCloseRef}
                    type="button"
                    onClick={() => {
                      setSidebarOpen(false);
                      mobileToggleRef.current?.focus();
                    }}
                    aria-label="Close consultation history"
                    className="flex size-9 items-center justify-center rounded-lg text-text-secondary hover:bg-muted cursor-pointer"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {renderSidebarBody()}
              </div>
            </div>
          )}

          {/* Main Consultation Column */}
          <main id="main-content" className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2.5 min-w-0">
                {historyCollapsed && (
                  <button
                    type="button"
                    onClick={() => setHistoryCollapsed(false)}
                    aria-label="Show consultation history"
                    className="hidden md:flex size-9 items-center justify-center rounded-xl border border-border bg-background text-text-secondary hover:text-foreground cursor-pointer"
                  >
                    <PanelLeftOpen className="size-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  ref={mobileToggleRef}
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open consultation history"
                  aria-expanded={sidebarOpen}
                  className="flex size-10 items-center justify-center rounded-xl border border-border bg-background text-text-secondary hover:text-foreground md:hidden cursor-pointer"
                >
                  <Menu className="size-4" aria-hidden="true" />
                </button>

                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-status-ai-bg text-status-ai-fg">
                  <ConsultIcon className="size-4" aria-hidden="true" />
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-sm font-bold text-foreground sm:text-base">
                      AI Skincare Consult
                    </h1>
                    <Badge variant="ai" className="hidden sm:inline-flex">
                      Guided
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-text-secondary">
                    Ingredient compatibility, routine planning, and skin photo Q&amp;A
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={newChat}
                className="shrink-0"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">New consult</span>
              </Button>
            </div>

            {/* Scrollable Messages Area */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={scrollRef}
                aria-busy={busy || loadingHistory}
                className="flex-1 overflow-y-auto overscroll-contain bg-background"
              >
                <div
                  ref={contentRef}
                  className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8"
                >
                  {loadingHistory ? (
                    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
                      <Spinner label="Loading conversation" size="md" />
                      <span className="text-xs font-medium text-text-secondary">
                        Loading consultation…
                      </span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="mx-auto max-w-lg py-10 text-center sm:py-16">
                      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-status-ai-bg text-status-ai-fg">
                        <ConsultIcon className="size-6" aria-hidden="true" />
                      </div>
                      <h2 className="font-editorial text-3xl font-semibold tracking-tight text-foreground">
                        How can I help your skin today?
                      </h2>
                      <p className="mt-2 text-sm text-text-secondary leading-relaxed">
                        Ask about active ingredient layering, upload up to 3 clear
                        skin photos, or explore tailored formulations. For
                        persistent medical concerns, consult a dermatologist.
                      </p>

                      <div className="mt-8 space-y-2.5 text-left">
                        <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                          Try asking
                        </p>
                        {SUGGESTIONS.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              setInput(suggestion);
                              textareaRef.current?.focus();
                            }}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50 cursor-pointer sm:text-sm"
                          >
                            <span>{suggestion}</span>
                            <span className="text-primary" aria-hidden="true">
                              →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m, i) =>
                      m.role === "user" ? (
                        <UserMessage
                          key={i}
                          content={m.content}
                          images={m.images}
                        />
                      ) : (
                        <AssistantMessage
                          key={i}
                          content={m.content}
                          reasoning={m.reasoning}
                          streaming={m.streaming}
                          reasoningActive={m.reasoningActive}
                          elapsedMs={
                            m.thinkingStartedAt
                              ? (m.thinkingEndedAt ?? Date.now()) -
                                m.thinkingStartedAt
                              : 0
                          }
                          copied={copiedIdx === i}
                          onCopy={() => copyMessage(i, m.content)}
                        />
                      ),
                    )
                  )}
                </div>
              </div>

              {showScrollBottom && (
                <button
                  type="button"
                  onClick={jumpToBottom}
                  aria-label="Scroll to latest message"
                  className="absolute bottom-4 right-4 z-20 flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md hover:bg-muted cursor-pointer sm:right-6"
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Uploaded Images Staging Bar */}
            {uploadedImages.length > 0 && (
              <div className="border-t border-border bg-muted/60 px-4 py-3 sm:px-6">
                <div className="mx-auto flex max-w-3xl flex-wrap gap-3">
                  {uploadedImages.map((img, idx) => (
                    <div key={idx} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.preview}
                        alt={`Attached image ${idx + 1}`}
                        className="size-16 rounded-xl border border-border object-cover sm:size-20"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Remove attached image ${idx + 1}`}
                        className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-foreground text-white shadow hover:opacity-90 cursor-pointer"
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Composer */}
            <div className="border-t border-border bg-card px-4 py-3 sm:px-6 sm:py-4">
              <div className="mx-auto max-w-3xl space-y-2">
                <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy || uploadedImages.length >= MAX_UPLOAD_IMAGES}
                    aria-label="Attach skin photo (max 3 images, 5 MB each)"
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl text-text-secondary hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ImagePlus className="size-4.5" aria-hidden="true" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    aria-label="Select images to attach"
                    onChange={(e) => void handleFileSelect(e)}
                    className="hidden"
                  />

                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                    rows={1}
                    aria-label="Message the AI skincare advisor"
                    placeholder={
                      busy
                        ? "Advisor is responding…"
                        : uploadedImages.length > 0
                          ? "Describe what you want checked in these photos…"
                          : "Ask about ingredients, routines, or concerns…"
                    }
                    disabled={busy}
                    className="max-h-[160px] min-h-10 flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-foreground placeholder:text-text-muted focus:outline-none disabled:opacity-55"
                  />

                  <Button
                    type="button"
                    size="icon"
                    loading={busy}
                    disabled={
                      busy || (!input.trim() && uploadedImages.length === 0)
                    }
                    onClick={() => void send()}
                    aria-label="Send message"
                    className="size-10 shrink-0 rounded-xl"
                  >
                    {!busy && <Send className="size-4" aria-hidden="true" />}
                  </Button>
                </div>

                <div className="flex items-center justify-between px-1 text-xs text-text-muted">
                  <span>
                    {uploadedImages.length > 0
                      ? `${uploadedImages.length}/${MAX_UPLOAD_IMAGES} photos attached`
                      : "Enter to send · Shift+Enter for new line"}
                  </span>
                  <span className="font-medium text-status-ai-fg">
                    {busy ? "Streaming…" : "Ready"}
                  </span>
                </div>
              </div>
            </div>
          </main>
        </div>
      )}
    </div>
  );
}
