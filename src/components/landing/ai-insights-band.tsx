"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BlurStaggerStatement, PillTag } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function AiInsightsBand() {
  const { prefersReducedMotion } = useLandingMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const leftSvgRef = useRef<SVGSVGElement>(null);
  const rightSvgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const section = sectionRef.current;
    const leftSvg = leftSvgRef.current;
    const rightSvg = rightSvgRef.current;
    if (!section || !leftSvg || !rightSvg) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        leftSvg,
        { yPercent: 10, xPercent: -4, rotate: -2 },
        {
          yPercent: -6,
          xPercent: 0,
          rotate: 1,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );

      gsap.fromTo(
        rightSvg,
        { yPercent: 12, xPercent: 4, rotate: 2 },
        {
          yPercent: -6,
          xPercent: 0,
          rotate: -1,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="AI-powered skincare insights"
      className="relative overflow-hidden bg-[#1C332E] py-28 text-white lg:py-36"
    >
      {/* Left Edge Botanical Artwork (~30% width, anchored flush bottom-left) */}
      <motion.svg
        ref={leftSvgRef}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 0.92, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.9, ease: EXPO_EASE }}
        aria-hidden="true"
        viewBox="0 0 420 380"
        fill="none"
        className="pointer-events-none absolute bottom-0 left-0 w-[44vw] max-w-[420px] min-w-[180px] will-change-transform sm:w-[30vw]"
      >
        <path
          d="M-10 380 C10 290, 62 225, 132 190 C104 258, 72 325, 25 380 Z"
          fill="#24463F"
        />
        <path
          d="M40 380 C76 300, 148 258, 224 252 C178 308, 128 348, 86 380 Z"
          fill="#24463F"
        />
        <path
          d="M0 245 C42 195, 96 174, 152 178 C110 218, 66 250, 0 278 Z"
          fill="#24463F"
          opacity="0.85"
        />

        <path
          d="M28 380 C45 270, 88 188, 134 110"
          stroke="#2E7A6B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M78 380 C115 292, 168 232, 244 176"
          stroke="#2E7A6B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M122 380 C168 318, 218 286, 286 270"
          stroke="#2E7A6B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        <g transform="translate(134 108)">
          <ellipse cx="0" cy="-16" rx="8" ry="16" fill="#E0A82E" />
          <ellipse cx="15" cy="-5" rx="8" ry="16" transform="rotate(72 15 -5)" fill="#E0A82E" />
          <ellipse cx="9" cy="13" rx="8" ry="16" transform="rotate(144 9 13)" fill="#E0A82E" />
          <ellipse cx="-9" cy="13" rx="8" ry="16" transform="rotate(216 -9 13)" fill="#E0A82E" />
          <ellipse cx="-15" cy="-5" rx="8" ry="16" transform="rotate(288 -15 -5)" fill="#E0A82E" />
          <circle cx="0" cy="0" r="6" fill="#1C332E" />
        </g>

        <g transform="translate(246 174)">
          <path d="M0 0 C-14 -24, 14 -24, 0 0 Z" fill="#C43C86" />
          <path d="M0 0 C22 -14, 22 14, 0 0 Z" fill="#C43C86" />
          <path d="M0 0 C14 24, -14 24, 0 0 Z" fill="#C43C86" />
          <path d="M0 0 C-22 14, -22 -14, 0 0 Z" fill="#C43C86" />
          <circle cx="0" cy="0" r="4.5" fill="#E0A82E" />
        </g>

        <g transform="translate(288 268) rotate(-18)">
          <path d="M0 -18 C11 -8, 11 10, 0 16 C-11 10, -11 -8, 0 -18 Z" fill="#A79CE3" />
        </g>
      </motion.svg>

      {/* Right Edge Botanical Artwork (~20% width, anchored flush bottom-right) */}
      <motion.svg
        ref={rightSvgRef}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 0.92, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.9, delay: 0.1, ease: EXPO_EASE }}
        aria-hidden="true"
        viewBox="0 0 300 320"
        fill="none"
        className="pointer-events-none absolute bottom-0 right-0 w-[34vw] max-w-[300px] min-w-[140px] will-change-transform sm:w-[20vw]"
      >
        <path
          d="M310 320 C268 232, 212 184, 140 164 C180 222, 224 276, 268 320 Z"
          fill="#24463F"
        />
        <path
          d="M275 320 C248 258, 218 220, 178 198 C196 244, 218 286, 245 320 Z"
          fill="#24463F"
          opacity="0.85"
        />
        <path
          d="M268 320 C246 238, 210 172, 166 106"
          stroke="#2E7A6B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M225 320 C190 264, 146 226, 92 204"
          stroke="#2E7A6B"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        <g transform="translate(166 104)">
          <ellipse cx="0" cy="-14" rx="7" ry="14" fill="#A79CE3" />
          <ellipse cx="13" cy="-4" rx="7" ry="14" transform="rotate(72 13 -4)" fill="#A79CE3" />
          <ellipse cx="8" cy="11" rx="7" ry="14" transform="rotate(144 8 11)" fill="#A79CE3" />
          <ellipse cx="-8" cy="11" rx="7" ry="14" transform="rotate(216 -8 11)" fill="#A79CE3" />
          <ellipse cx="-13" cy="-4" rx="7" ry="14" transform="rotate(288 -13 -4)" fill="#A79CE3" />
          <circle cx="0" cy="0" r="5" fill="#E0A82E" />
        </g>

        <circle cx="92" cy="204" r="9" fill="#C43C86" />
        <circle cx="92" cy="204" r="3.5" fill="#1C332E" />
        <circle cx="196" cy="158" r="5" fill="#E0A82E" />
      </motion.svg>

      {/* Spotless Centered Editorial Statement */}
      <div className="relative z-10 mx-auto max-w-[680px] px-6 text-center">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.55, ease: EXPO_EASE }}
          className="mb-6"
        >
          <PillTag variant="dark">AI Skin Intelligence</PillTag>
        </motion.div>

        <BlurStaggerStatement
          as="h2"
          className="text-[clamp(26px,2.8vw,38px)] text-white"
          segments={[
            {
              text: "AI-powered insights that reveal your skin type, spot active conflicts, and",
            },
            {
              text: "recommend the perfect routine.",
              italic: true,
            },
          ]}
        />

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.6, delay: 0.18, ease: EXPO_EASE }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href="/chat"
            className="inline-flex items-center rounded-full border border-white/50 px-5 py-2.5 text-[11px] font-medium text-white transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] hover:bg-white hover:text-[#1C332E]"
          >
            Start AI Consult
          </Link>
          <Link
            href="/shop/routine"
            className="inline-flex items-center rounded-full border border-white/25 px-5 py-2.5 text-[11px] font-medium text-white/85 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] hover:border-white/60 hover:text-white"
          >
            Audit AM/PM Routine
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
