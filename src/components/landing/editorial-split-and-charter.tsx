"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  BlurRevealText,
  BlurStaggerStatement,
  PillTag,
} from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";
import type { LandingShop } from "./types";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const VIEWPORT_SAFE = { once: true, amount: "some" as const };

export function EditorialSplitSection() {
  const { prefersReducedMotion } = useLandingMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const leftImgRef = useRef<HTMLImageElement>(null);
  const rightThumbRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const section = sectionRef.current;
    const leftImg = leftImgRef.current;
    const rightThumb = rightThumbRef.current;
    if (!section || !leftImg || !rightThumb) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        leftImg,
        { yPercent: -6, scale: 1.12 },
        {
          yPercent: 6,
          scale: 1.0,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.65,
          },
        }
      );

      gsap.fromTo(
        rightThumb,
        { yPercent: 8, scale: 1.14 },
        {
          yPercent: -6,
          scale: 1.0,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.75,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="More than skincare, it's self-care"
      className="grid min-h-[88vh] w-full grid-cols-1 lg:grid-cols-2"
    >
      {/* Left 50%: Always-visible full-bleed dark moody photo with smooth entrance + GSAP scroll parallax */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 0.98 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={VIEWPORT_SAFE}
        transition={{ duration: 0.85, ease: EXPO_EASE }}
        className="relative min-h-[54vh] w-full overflow-hidden rounded-none bg-[#121817] lg:min-h-[88vh]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={leftImgRef}
          src="/images/editorial/split-main.jpg"
          alt="Moody botanical serum bottle in apothecary light"
          className="size-full object-cover will-change-transform"
        />
      </motion.div>

      {/* Right 50%: Deep Forest Charcoal centered editorial stack */}
      <div className="flex items-center justify-center bg-[#192221] text-white">
        <div className="mx-auto max-w-[400px] px-6 py-20 text-center lg:py-24">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_SAFE}
            transition={{ duration: 0.55, ease: EXPO_EASE }}
          >
            <PillTag variant="dark">Ingredient-First Standard</PillTag>
          </motion.div>

          <BlurRevealText
            as="h2"
            delayMs={60}
            className="mt-6 text-[clamp(32px,3.2vw,44px)] font-normal tracking-[-0.025em] leading-[1.02]"
          >
            More Than Skincare
            <br />
            It&apos;s{" "}
            <span className="font-serif italic text-[1.08em] leading-[0.94]">
              Self-Care.
            </span>
          </BlurRevealText>

          {/* Properly scaled square editorial detail frame with Framer entrance + GSAP scroll parallax */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={VIEWPORT_SAFE}
            transition={{ duration: 0.75, delay: 0.1, ease: EXPO_EASE }}
            className="mx-auto my-8 aspect-square w-[200px] overflow-hidden rounded-none bg-[#121817] sm:w-[230px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={rightThumbRef}
              src="/images/editorial/split-thumb.jpg"
              alt="Intimate skincare serum droplet detail"
              className="size-full object-cover will-change-transform"
            />
          </motion.div>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_SAFE}
            transition={{ duration: 0.6, delay: 0.16, ease: EXPO_EASE }}
            className="mx-auto max-w-[330px] text-[12px] leading-[1.65] text-white/85"
          >
            We curate small-batch botanical dermatology studios across Nepal—so every serum,
            cleanser, and barrier cream respects both skin physiology and full disclosure.
          </motion.p>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_SAFE}
            transition={{ duration: 0.55, delay: 0.22, ease: EXPO_EASE }}
            className="mt-7"
          >
            <Link
              href="/shops"
              className="group inline-flex items-center gap-1.5 border-b border-white/40 pb-0.5 text-[11px] font-medium text-white transition-colors hover:border-white"
            >
              <span>Learn More About Lucent</span>
              <span
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-0.5"
              >
                »
              </span>
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

interface FormulationCharterSectionProps {
  verifiedShops: LandingShop[];
}

export function FormulationCharterSection({
  verifiedShops,
}: FormulationCharterSectionProps) {
  const { prefersReducedMotion } = useLandingMotion();
  const portraitWrapRef = useRef<HTMLDivElement>(null);
  const portraitImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const wrap = portraitWrapRef.current;
    const img = portraitImgRef.current;
    if (!wrap || !img) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        img,
        { yPercent: -6, scale: 1.12 },
        {
          yPercent: 6,
          scale: 1.0,
          ease: "none",
          scrollTrigger: {
            trigger: wrap,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.65,
          },
        }
      );
    }, portraitWrapRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      aria-label="Formulation charter and verified apothecaries"
      className="bg-[#F0FAFB] text-[#121817]"
    >
      {/* Balanced 12-Column Editorial Showcase */}
      <div className="mx-auto max-w-[1280px] px-6 py-24 lg:py-32">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left: Statement + Charter Link */}
          <div className="lg:col-span-7">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.5, ease: EXPO_EASE }}
              className="mb-6"
            >
              <PillTag variant="light">Nepal Apothecary Standard</PillTag>
            </motion.div>

            <BlurStaggerStatement
              as="h2"
              className="text-[clamp(28px,3.1vw,42px)] text-[#121817]"
              segments={[
                {
                  text: "Our verified Nepal apothecaries craft formulations inspired by",
                },
                {
                  text: "the skin's natural balance, using transparent and effective active ingredients.",
                  italic: true,
                },
              ]}
            />

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.55, delay: 0.14, ease: EXPO_EASE }}
              className="mt-6 max-w-[460px] text-[12.5px] leading-[1.65] text-[#6E7775]"
            >
              Every studio partner undergoes manual verification for batch traceability, full
              INCI disclosure, and gentle, barrier-safe active concentrations.
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.55, delay: 0.2, ease: EXPO_EASE }}
              className="mt-8"
            >
              <Link
                href="/shops"
                className="group inline-flex items-center gap-2 rounded-full bg-[#121817] px-5 py-2.5 text-[11px] font-medium text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] hover:bg-[#121817]/88"
              >
                <span>Verified Apothecaries Charter</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-300 group-hover:translate-x-0.5"
                >
                  »
                </span>
              </Link>
            </motion.div>
          </div>

          {/* Right: Commanding 2:3 Portrait matching photo proportions */}
          <div className="lg:col-span-5">
            <motion.figure
              ref={portraitWrapRef}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.85, ease: EXPO_EASE }}
              className="mx-auto w-full max-w-[360px] lg:ml-auto lg:mr-0"
            >
              <div className="aspect-[2/3] w-full overflow-hidden rounded-none bg-[#E6ECEC]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={portraitImgRef}
                  src="/images/editorial/charter-portrait.jpg"
                  alt="Natural skin portrait holding glass serum dropper in daylight"
                  className="size-full object-cover object-top will-change-transform"
                />
              </div>
              <figcaption className="mt-3 flex items-center justify-between border-t border-[#121817]/10 pt-2.5 text-[10.5px] text-[#6E7775]">
                <span>Barrier-first formulation standard</span>
                <span className="tabular-nums">100% INCI</span>
              </figcaption>
            </motion.figure>
          </div>
        </div>

        {/* Live Verified Apothecaries 3-Column Strip */}
        {verifiedShops.length > 0 && (
          <div className="mt-20 grid grid-cols-1 border-t border-[#121817]/12 md:grid-cols-3">
            {verifiedShops.map((shop, idx) => (
              <motion.div
                key={shop.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_SAFE}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.08,
                  ease: EXPO_EASE,
                }}
                className={`group flex flex-col justify-between py-8 md:px-7 ${
                  idx === 0 ? "md:pl-0" : ""
                } ${idx === verifiedShops.length - 1 ? "md:pr-0" : ""} ${
                  idx > 0
                    ? "border-t border-[#121817]/12 md:border-t-0 md:border-l"
                    : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-none border border-[#121817]/15 bg-[#E6ECEC] text-[12px] font-semibold text-[#121817]">
                        {shop.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={shop.logo}
                            alt={shop.storeName}
                            className="size-full object-cover"
                          />
                        ) : (
                          shop.storeName.slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <h3 className="truncate text-[15px] font-medium text-[#121817]">
                        {shop.storeName}
                      </h3>
                    </div>
                    <span className="shrink-0 text-[11px] tabular-nums text-[#6E7775]">
                      {shop.productCount}{" "}
                      {shop.productCount === 1 ? "formulation" : "formulations"}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-[12px] leading-[1.6] text-[#6E7775]">
                    {shop.bio ||
                      "Verified Nepal botanical skincare studio with full INCI ingredient disclosure."}
                  </p>
                </div>

                <Link
                  href={`/shops/${shop.storeSlug}`}
                  className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#121817] transition-opacity group-hover:opacity-75"
                >
                  <span>Visit studio</span>
                  <span
                    aria-hidden="true"
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  >
                    »
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
