"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BlurRevealText } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function MaskedBottleReveal() {
  const { prefersReducedMotion } = useLandingMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cutoutRef = useRef<SVGGElement>(null);
  const overlayRectRef = useRef<SVGRectElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const stage = stageRef.current;
    const video = videoRef.current;
    const cutout = cutoutRef.current;
    const overlayRect = overlayRectRef.current;
    if (!stage || !video || !cutout || !overlayRect) return;

    const proxy = { scale: 1 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
        },
      });

      // Zoom the centered bottle cutout symmetrically around SVG (500, 500)
      tl.to(
        proxy,
        {
          scale: 26,
          ease: "power2.in",
          duration: 0.78,
          onUpdate: () => {
            cutout.setAttribute(
              "transform",
              `translate(500 500) scale(${proxy.scale.toFixed(3)})`
            );
          },
        },
        0
      );

      // Fade out mask overlay completely once bottle fills viewport
      tl.fromTo(
        overlayRect,
        { opacity: 1 },
        { opacity: 0, ease: "none", duration: 0.14 },
        0.66
      );

      tl.fromTo(
        video,
        { scale: 1.02 },
        { scale: 1.12, ease: "none", duration: 1 },
        0
      );
    }, stageRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      ref={stageRef}
      aria-label="Smart Skin Checking, Smarter Care"
      className={cn(
        "relative w-full bg-[#0B0D0C]",
        prefersReducedMotion ? "h-[100svh]" : "h-[240vh]"
      )}
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#0B0D0C]">
        {/* Full-bleed background video */}
        <video
          ref={videoRef}
          autoPlay={!prefersReducedMotion}
          muted
          loop
          playsInline
          poster="/videos/reveal-poster.webp"
          className="size-full object-cover will-change-transform"
        >
          <source src="/videos/reveal.mp4" type="video/mp4" />
        </video>

        {/* Serum dropper bottle + droplet cutout mask centered strictly at (500, 500) */}
        {!prefersReducedMotion && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 size-full"
          >
            <defs>
              <mask id="lucent-serum-cutout" maskUnits="userSpaceOnUse">
                <rect x="-2500" y="-2500" width="6000" height="6000" fill="white" />
                {/* Paths centered around (0,0) inside the wide bottle body so scaling expands dead-center */}
                <g ref={cutoutRef} transform="translate(500 500) scale(1)" fill="black">
                  {/* Suspended botanical droplet above dropper */}
                  <path d="M0 -215 C0 -215 16 -192 16 -182 C16 -173 8.8 -166 0 -166 C-8.8 -166 -16 -173 -16 -182 C-16 -192 0 -215 0 -215 Z" />
                  {/* Dropper bulb + collar */}
                  <path d="M-13 -154 C-13 -163 13 -163 13 -154 L15 -128 L-15 -128 Z" />
                  <rect x="-22" y="-126" width="44" height="16" rx="2" />
                  {/* Neck + rounded shoulder + wide apothecary body centered at (0,0) */}
                  <path d="M-18 -108 L18 -108 L18 -96 C44 -90 56 -74 56 -52 L56 108 C56 118 48 126 38 126 L-38 126 C-48 126 -56 118 -56 108 L-56 -52 C-56 -74 -44 -90 -18 -96 Z" />
                </g>
              </mask>
            </defs>
            <rect
              ref={overlayRectRef}
              x="-2500"
              y="-2500"
              width="6000"
              height="6000"
              fill="#0B0D0C"
              mask="url(#lucent-serum-cutout)"
            />
          </svg>
        )}

        {/* Soft lower vignette for editorial contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/80 via-black/30 to-transparent"
        />

        {/* Centered H2 & Outline Pill CTA */}
        <div className="relative z-10 flex size-full flex-col items-center justify-end px-6 pb-16 text-center text-white sm:pb-20">
          <BlurRevealText
            as="h2"
            className="text-[clamp(34px,4vw,54px)] font-normal tracking-[-0.025em] leading-[1.03]"
          >
            Smart Skin{" "}
            <span className="font-serif italic text-[1.08em] leading-[0.94]">
              Checking,
            </span>
            <br />
            Smarter{" "}
            <span className="font-serif italic text-[1.08em] leading-[0.94]">
              Care.
            </span>
          </BlurRevealText>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.55, delay: 0.1, ease: EXPO_EASE }}
            className="mt-6"
          >
            <Link
              href="/chat"
              className="inline-flex items-center rounded-full border border-white/60 px-6 py-2.5 text-[11px] font-medium text-white transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] hover:bg-white hover:text-[#0B0D0C]"
            >
              Get Started
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
