"use client";

import type { ReactNode } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  type HTMLMotionProps,
} from "framer-motion";
import { cn } from "@/lib/utils";

export const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const VIEWPORT_ONCE = {
  once: true,
  amount: "some" as const,
};

interface MountRevealProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/**
 * Immediate entrance animation for above-the-fold hero content.
 */
export function MountReveal({
  children,
  delay = 0,
  y = 14,
  className,
  ...rest
}: MountRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.01, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, delay, ease: EXPO_EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/**
 * Scroll-triggered entrance with exponential deceleration and guaranteed visibility.
 */
export function ScrollReveal({
  children,
  delay = 0,
  y = 18,
  className,
  ...rest
}: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.01, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.52, delay, ease: EXPO_EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface ScrollStaggerItemProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  index?: number;
  className?: string;
}

/**
 * Individual card/row item that smoothly eases in on scroll with a bounded stagger cap.
 */
export function ScrollStaggerItem({
  children,
  index = 0,
  className,
  ...rest
}: ScrollStaggerItemProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const delay = Math.min((index % 8) * 0.04, 0.24);

  return (
    <motion.div
      initial={{ opacity: 0.01, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.46, delay, ease: EXPO_EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Hairline scroll-depth indicator pinned cleanly beneath the sticky navbar or viewport top.
 */
export function ScrollProgressLine({ className }: { className?: string }) {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-primary/85",
        className,
      )}
    />
  );
}
