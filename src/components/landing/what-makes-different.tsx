"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BlurRevealText, PillTag } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const DIFFERENTIATORS = [
  {
    pill: "Full INCI lists.",
    title: "Ingredient Transparency",
    copy: "Every active concentration and full INCI list disclosed before you add to cart.",
    image: "/images/editorial/diff-1.jpg",
    alt: "Amber glass serum dropper bottle on wooden tray",
  },
  {
    pill: "Admin-vetted.",
    title: "Verified Apothecaries",
    copy: "Every Nepal skincare studio is manually reviewed and verified by Lucent.",
    image: "/images/editorial/diff-2.jpg",
    alt: "Apothecary botanical formulation jars and eucalyptus leaves",
  },
  {
    pill: "Barrier-first.",
    title: "Conflict Guardrails",
    copy: "Automatic AM/PM checks flag harsh combos like retinoids with strong acids.",
    image: "/images/editorial/diff-3.jpg",
    alt: "Golden skincare serum droplet resting on glass pipette",
  },
  {
    pill: "Across Nepal.",
    title: "Pin-Drop Delivery",
    copy: "OpenStreetMap pin-drop delivery and reliable Cash on Delivery nationwide.",
    image: "/images/editorial/diff-4.jpg",
    alt: "Amber dropper bottle and stone in warm architectural light",
  },
];

export function WhatMakesDifferent() {
  const { prefersReducedMotion } = useLandingMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!section || !viewport || !track) return;

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const getTravelDistance = () => {
        const overflow = track.scrollWidth - viewport.clientWidth;
        return overflow > 0 ? overflow : 0;
      };

      const tween = gsap.to(track, {
        x: () => -getTravelDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${Math.max(getTravelDistance() + 360, 600)}`,
          pin: true,
          scrub: 0.85,
          invalidateOnRefresh: true,
          anticipatePin: 1,
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    });

    return () => mm.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="What makes Lucent different"
      className="bg-[#0B0D0C] text-white"
    >
      {/* Header aligned to inner inset */}
      <div className="px-[8vw] pt-20 pb-12 lg:px-[12vw]">
        <BlurRevealText
          as="h2"
          className="text-[clamp(34px,3.6vw,48px)] font-normal tracking-[-0.025em] leading-[1.02]"
        >
          What Makes
          <br />
          Us{" "}
          <span className="font-serif italic text-[1.08em] leading-[0.94]">
            Different?
          </span>
        </BlurRevealText>
      </div>

      {/* Horizontal Track: Pinned on lg+, horizontal snap-scroll on mobile */}
      <div
        ref={viewportRef}
        className="w-full overflow-x-auto border-y border-white/15 scrollbar-none lg:overflow-hidden"
      >
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory lg:w-max lg:snap-none lg:pl-[12vw] lg:pr-[8vw]"
        >
          {DIFFERENTIATORS.map((col, idx) => (
            <motion.div
              key={col.title}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{
                duration: 0.65,
                delay: idx * 0.08,
                ease: EXPO_EASE,
              }}
              className="group relative flex h-[460px] w-[82vw] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-none border-r border-white/15 bg-[#121817] p-8 first:border-l sm:w-[48vw] lg:w-[30vw] lg:min-w-[340px] lg:p-10"
            >
              {/* Always-visible editorial photography with hover zoom + illumination */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={col.image}
                alt={col.alt}
                loading="lazy"
                className="pointer-events-none absolute inset-0 size-full scale-100 object-cover opacity-70 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:opacity-95"
              />
              {/* Editorial readability scrim: balanced contrast initially, opens smoothly on hover */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/48 to-black/55 transition-opacity duration-500 group-hover:opacity-75"
              />

              {/* Top Pill & Index */}
              <div className="relative z-10 flex items-center justify-between">
                <PillTag variant="dark" className="bg-black/25 backdrop-blur-[2px]">
                  {col.pill}
                </PillTag>
                <span className="text-[11px] tabular-nums text-white/60">
                  0{idx + 1}
                </span>
              </div>

              {/* Bottom Title & Copy */}
              <div className="relative z-10 max-w-[280px] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1">
                <h3 className="text-[20px] font-medium tracking-[-0.02em] text-white">
                  {col.title}
                </h3>
                <p className="mt-3 text-[12.5px] leading-[1.6] text-white/80 transition-colors group-hover:text-white">
                  {col.copy}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
