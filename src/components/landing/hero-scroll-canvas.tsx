"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Download, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { BlurRevealText } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const TOTAL_FRAMES = 108;
const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function frameUrl(index: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
  return `/frames/hero/frame-${String(clamped + 1).padStart(4, "0")}.webp`;
}

interface HeroScrollCanvasProps {
  isAuthenticated: boolean;
}

const HERO_NAV_LINKS = [
  { label: "Formulations", href: "/shop" },
  { label: "Daily Rituals", href: "#daily-essentials" },
  { label: "AI Consult", href: "/chat" },
  { label: "Apothecaries", href: "/shops" },
  { label: "Routine", href: "/shop/routine" },
];

export function HeroScrollCanvas({ isAuthenticated }: HeroScrollCanvasProps) {
  const { prefersReducedMotion } = useLandingMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const framesRef = useRef<(HTMLImageElement | null)[]>(
    Array.from({ length: TOTAL_FRAMES }, () => null)
  );
  const targetFrameRef = useRef(0);
  const renderedFloatRef = useRef(0);
  const renderedIntRef = useRef(-1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const drawFrame = (index: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let img = framesRef.current[index];
    if (!img || !img.complete || img.naturalWidth === 0) {
      for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
        const prev = framesRef.current[index - offset];
        if (prev && prev.complete && prev.naturalWidth > 0) {
          img = prev;
          break;
        }
        const next = framesRef.current[index + offset];
        if (next && next.complete && next.naturalWidth > 0) {
          img = next;
          break;
        }
      }
    }
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (cssWidth === 0 || cssHeight === 0) return;

    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = targetW / targetH;
    let drawW = targetW;
    let drawH = targetH;
    let drawX = 0;
    let drawY = 0;

    if (canvasRatio > imgRatio) {
      drawW = targetW;
      drawH = targetW / imgRatio;
      drawY = (targetH - drawH) * 0.5;
    } else {
      drawH = targetH;
      drawW = targetH * imgRatio;
      drawX = (targetW - drawW) * 0.65;
    }

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  };

  useEffect(() => {
    let cancelled = false;

    const first = new Image();
    first.decoding = "async";
    first.src = frameUrl(0);
    first.onload = () => {
      if (cancelled) return;
      framesRef.current[0] = first;
      renderedIntRef.current = 0;
      drawFrame(0);
    };

    if (!prefersReducedMotion) {
      let nextIndex = 1;
      const BATCH_SIZE = 12;

      const loadNextBatch = () => {
        if (cancelled || nextIndex >= TOTAL_FRAMES) return;
        let pendingInBatch = 0;
        const end = Math.min(TOTAL_FRAMES, nextIndex + BATCH_SIZE);

        for (let i = nextIndex; i < end; i++) {
          pendingInBatch++;
          const idx = i;
          const img = new Image();
          img.decoding = "async";
          img.src = frameUrl(idx);
          const settle = () => {
            if (cancelled) return;
            framesRef.current[idx] = img;
            if (idx === renderedIntRef.current) {
              drawFrame(idx);
            }
            pendingInBatch--;
            if (pendingInBatch === 0) {
              nextIndex = end;
              globalThis.setTimeout(loadNextBatch, 10);
            }
          };
          img.onload = settle;
          img.onerror = settle;
        }
      };

      const startTimer = globalThis.setTimeout(loadNextBatch, 20);
      return () => {
        cancelled = true;
        globalThis.clearTimeout(startTimer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    const handleResize = () => {
      const idx = Math.max(0, renderedIntRef.current);
      drawFrame(idx);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      targetFrameRef.current = 0;
      renderedFloatRef.current = 0;
      renderedIntRef.current = 0;
      drawFrame(0);
      return;
    }

    const track = trackRef.current;
    const copyEl = copyRef.current;
    if (!track) return;

    let rafId = 0;
    const renderLoop = () => {
      const target = targetFrameRef.current;
      const current = renderedFloatRef.current;
      const diff = target - current;

      if (Math.abs(diff) > 0.05) {
        renderedFloatRef.current = current + diff * 0.22;
      } else {
        renderedFloatRef.current = target;
      }

      const nextInt = Math.round(renderedFloatRef.current);
      if (nextInt !== renderedIntRef.current) {
        renderedIntRef.current = nextInt;
        drawFrame(nextInt);
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };
    rafId = window.requestAnimationFrame(renderLoop);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: track,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          targetFrameRef.current = self.progress * (TOTAL_FRAMES - 1);
        },
      });

      if (copyEl) {
        gsap.to(copyEl, {
          y: -36,
          opacity: 0.15,
          ease: "none",
          scrollTrigger: {
            trigger: track,
            start: "25% top",
            end: "75% bottom",
            scrub: true,
          },
        });
      }
    }, trackRef);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [prefersReducedMotion]);

  const accountHref = isAuthenticated ? "/shop/dashboard" : "/sign-in";

  return (
    <section
      ref={trackRef}
      aria-label="Lucent Botanical Skincare Hero"
      className={cn(
        "relative w-full bg-[#ECE5D8]",
        prefersReducedMotion ? "h-[100svh]" : "h-[280vh]"
      )}
    >
      {/* Non-sticky Overlay Nav — fades/glides in smoothly on mount & scrolls away with hero */}
      <motion.header
        initial={prefersReducedMotion ? false : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EXPO_EASE }}
        className="absolute inset-x-0 top-0 z-30"
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 sm:h-[72px]">
          <Link
            href="/"
            className="text-[22px] font-bold tracking-[-0.03em] text-[#121817] transition-opacity hover:opacity-80"
          >
            Lucent
          </Link>

          <nav
            aria-label="Hero primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {HERO_NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-[11px] font-medium text-[#121817]/80 transition-colors hover:text-[#121817]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/shop"
              aria-label="Search formulations"
              className="inline-flex size-8 items-center justify-center rounded-full border border-[#121817]/35 text-[#121817] transition-colors hover:bg-[#121817]/8"
            >
              <Search className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              href="/shop/cart"
              aria-label="Shopping bag"
              className="inline-flex size-8 items-center justify-center rounded-full border border-[#121817]/35 text-[#121817] transition-colors hover:bg-[#121817]/8"
            >
              <ShoppingBag className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              href={accountHref}
              aria-label={isAuthenticated ? "My dashboard" : "Sign in"}
              className="inline-flex size-8 items-center justify-center rounded-full bg-[#121817] text-white transition-colors hover:bg-[#121817]/85"
            >
              <User className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex size-8 items-center justify-center rounded-full border border-[#121817]/35 text-[#121817] transition-colors hover:bg-[#121817]/8 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Menu className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden mx-6 border border-[#121817]/15 bg-[#F0FAFB]/95 px-5 py-4 backdrop-blur-md"
          >
            <ul className="flex flex-col gap-3">
              {HERO_NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 text-[13px] font-medium text-[#121817]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/download"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#121817] px-4 py-2 text-[11px] font-medium text-white"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Get Android App
                </Link>
              </li>
            </ul>
          </nav>
        )}
      </motion.header>

      {/* Sticky 100svh Canvas Stage */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#ECE5D8]">
        {/* Smooth right-to-left pan & zoom-settle on initial page mount */}
        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : {
                  x: 42,
                  scale: 1.07,
                  opacity: 0.65,
                }
          }
          animate={{
            x: 0,
            scale: 1,
            opacity: 1,
          }}
          transition={{ duration: 1.15, ease: EXPO_EASE }}
          className="size-full will-change-transform"
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="block size-full"
          />
        </motion.div>

        {/* Subtle warm travertine scrims for razor-sharp dark-ink contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#EDE6D8]/65 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[72%] bg-gradient-to-r from-[#EDE6D8]/70 via-[#EDE6D8]/35 to-transparent sm:w-[54%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-[#EDE6D8]/80 via-[#EDE6D8]/35 to-transparent md:h-48 md:from-[#EDE6D8]/45 md:via-transparent"
        />

        {/* Hero Copy Block — left/bottom-left travertine negative space */}
        <div
          ref={copyRef}
          className="pointer-events-none absolute inset-0 z-20 mx-auto flex max-w-[1280px] flex-col justify-end px-6 pb-10 sm:pb-14 lg:pb-16"
        >
          <div className="pointer-events-auto max-w-[560px]">
            <BlurRevealText
              as="h1"
              immediate
              delayMs={100}
              className="text-[clamp(38px,4.4vw,60px)] font-normal tracking-[-0.025em] leading-[1.02] text-[#121817]"
            >
              Skincare That Reads
              <br />
              Your Skin{" "}
              <span className="font-serif italic text-[1.08em] leading-[0.94] tracking-[-0.01em]">
                Story Back.
              </span>
            </BlurRevealText>

            <BlurRevealText
              as="p"
              immediate
              delayMs={200}
              className="mt-4 max-w-[320px] text-[12px] leading-[1.55] text-[#121817]/80"
            >
              Ingredient-transparent formulations from verified Nepal apothecaries,
              active conflict checks, and an AI skincare advisor built for your barrier.
            </BlurRevealText>

            <BlurRevealText
              immediate
              delayMs={280}
              className="mt-6 flex flex-wrap items-center gap-2.5"
            >
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-[#121817] px-5 py-2.5 text-[11px] font-medium text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] hover:bg-[#121817]/88"
              >
                <span>Explore Formulations</span>
                <span aria-hidden="true">»</span>
              </Link>
              <Link
                href={isAuthenticated ? "/shop/dashboard" : "/chat"}
                className="inline-flex items-center rounded-full border border-[#121817]/35 px-4.5 py-2.5 text-[11px] font-medium text-[#121817] transition-colors hover:bg-[#121817]/8"
              >
                {isAuthenticated ? "My Dashboard" : "Start AI Consult"}
              </Link>
              <Link
                href="/download"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#121817]/35 bg-[#F0FAFB]/70 px-4.5 py-2.5 text-[11px] font-medium text-[#121817] transition-colors hover:bg-[#F0FAFB]"
              >
                <Download className="size-3.5" aria-hidden="true" />
                Get Android App
              </Link>
            </BlurRevealText>
          </div>
        </div>
      </div>
    </section>
  );
}
