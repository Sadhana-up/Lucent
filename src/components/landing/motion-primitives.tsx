"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useLandingMotion } from "./smooth-scroll-provider";

interface BlurRevealTextProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  delayMs?: number;
  immediate?: boolean;
}

/**
 * Signature Lucent entrance: blur(8px) + opacity 0 + y(16px) -> crisp in 380ms.
 * Respects prefers-reduced-motion by rendering crisp immediately.
 */
export function BlurRevealText({
  children,
  as: Tag = "div",
  className,
  delayMs = 0,
  immediate = false,
}: BlurRevealTextProps) {
  const { prefersReducedMotion } = useLandingMotion();
  const ref = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(immediate);

  useEffect(() => {
    if (prefersReducedMotion || immediate) {
      return;
    }

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate, prefersReducedMotion]);

  const isVisible = prefersReducedMotion || immediate || revealed;

  return (
    <Tag
      ref={ref}
      style={{
        transitionDuration: prefersReducedMotion ? "0ms" : "380ms",
        transitionDelay: prefersReducedMotion ? "0ms" : `${delayMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        transitionProperty: "opacity, transform, filter",
      }}
      className={cn(
        isVisible
          ? "opacity-100 translate-y-0 blur-0"
          : "opacity-0 translate-y-4 blur-[8px]",
        className
      )}
    >
      {children}
    </Tag>
  );
}

interface BlurWordSegment {
  text: string;
  italic?: boolean;
}

interface BlurStaggerStatementProps {
  segments: BlurWordSegment[];
  as?: ElementType;
  className?: string;
  staggerMs?: number;
}

/**
 * Per-word blur reveal for large editorial statement sections while keeping
 * upright Inter Tight and italic Instrument Serif segments seamlessly inline.
 */
export function BlurStaggerStatement({
  segments,
  as: Tag = "h2",
  className,
  staggerMs = 28,
}: BlurStaggerStatementProps) {
  const { prefersReducedMotion } = useLandingMotion();
  const ref = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const isVisible = prefersReducedMotion || revealed;

  const words: { word: string; italic?: boolean; index: number }[] = [];
  let idx = 0;
  for (const seg of segments) {
    const parts = seg.text.split(/\s+/).filter(Boolean);
    for (const word of parts) {
      words.push({ word, italic: seg.italic, index: idx++ });
    }
  }

  return (
    <Tag ref={ref} className={cn("tracking-[-0.025em] leading-[1.06] font-normal", className)}>
      {words.map((item, i) => (
        <span
          key={`${item.word}-${i}`}
          style={{
            transitionDuration: prefersReducedMotion ? "0ms" : "380ms",
            transitionDelay: prefersReducedMotion ? "0ms" : `${Math.min(item.index * staggerMs, 480)}ms`,
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            transitionProperty: "opacity, transform, filter",
          }}
          className={cn(
            "inline-block mr-[0.24em] last:mr-0",
            item.italic && "font-serif italic text-[1.08em] leading-[0.96] tracking-[-0.01em]",
            isVisible
              ? "opacity-100 translate-y-0 blur-0"
              : "opacity-0 translate-y-3 blur-[8px]"
          )}
        >
          {item.word}
        </span>
      ))}
    </Tag>
  );
}

interface PillTagProps {
  children: ReactNode;
  variant?: "light" | "dark";
  className?: string;
}

export function PillTag({ children, variant = "light", className }: PillTagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3.5 py-1.5 text-[10px] font-medium leading-none tracking-normal",
        variant === "dark"
          ? "border-white/35 text-white/90"
          : "border-[#121817]/25 text-[#121817]/85",
        className
      )}
    >
      {children}
    </span>
  );
}
