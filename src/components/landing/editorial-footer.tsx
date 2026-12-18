"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BlurRevealText, PillTag } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const VIEWPORT_SAFE = { once: true, amount: "some" as const };
const WORDMARK_LETTERS = ["L", "u", "c", "e", "n", "t"];

const FOOTER_COLUMNS = [
  {
    heading: "Formulations",
    links: [
      { label: "Shop All", href: "/shop" },
      { label: "Verified Apothecaries", href: "/shops" },
      { label: "Daily Rituals", href: "#daily-essentials" },
      { label: "Shopping Bag", href: "/shop/cart" },
    ],
  },
  {
    heading: "Care & Guidance",
    links: [
      { label: "Get Android App", href: "/download" },
      { label: "AI Skin Consult", href: "/chat" },
      { label: "AM/PM Routine Builder", href: "/shop/routine" },
      { label: "Member Dashboard", href: "/shop/dashboard" },
      { label: "Contact Support", href: "/contact" },
    ],
  },
  {
    heading: "Studios & Account",
    links: [
      { label: "Sign In", href: "/sign-in" },
      { label: "Sell on Lucent", href: "/seller" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export function EditorialFooter() {
  const { prefersReducedMotion } = useLandingMotion();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeLetter, setActiveLetter] = useState<number | null>(null);
  const wordmarkWrapRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const year = new Date().getFullYear();

  useEffect(() => {
    if (prefersReducedMotion) return;
    const wrap = wordmarkWrapRef.current;
    const wordmark = wordmarkRef.current;
    if (!wrap || !wordmark) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordmark,
        { yPercent: 26, opacity: 0.72 },
        {
          yPercent: 6,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: wrap,
            start: "top bottom",
            end: "bottom bottom",
            scrub: true,
          },
        }
      );
    }, wordmarkWrapRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    setErrorMsg("");
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="overflow-hidden border-t border-[#121817]/10 bg-[#F0FAFB] pt-24 text-[#121817] lg:pt-32">
      <div className="mx-auto max-w-[1280px] px-6">
        {/* Top Editorial Grid */}
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-12">
          {/* Left: Dispatch CTA & Subscribe Form */}
          <div className="lg:col-span-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.5, ease: EXPO_EASE }}
              className="mb-5"
            >
              <PillTag variant="light">Lucent Dispatch</PillTag>
            </motion.div>

            <BlurRevealText
              as="h2"
              className="max-w-[480px] text-[clamp(28px,3vw,38px)] font-normal tracking-[-0.025em] leading-[1.06]"
            >
              Join our community or
              <br />
              contact us directly{" "}
              <span className="font-serif italic text-[1.08em] leading-[0.95]">
                for tailored skincare guidance.
              </span>
            </BlurRevealText>

            <motion.form
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_SAFE}
              transition={{ duration: 0.55, delay: 0.08, ease: EXPO_EASE }}
              onSubmit={handleSubmit}
              noValidate
              className="mt-7 max-w-[420px]"
            >
              <div className="flex h-[48px] items-center rounded-full bg-[#E6ECEC] p-1 pl-5 transition-colors focus-within:bg-[#DDE6E6]">
                <label htmlFor="landing-subscribe-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="landing-subscribe-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (subscribed) setSubscribed(false);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder="Email address here"
                  className="min-w-0 flex-1 bg-transparent text-[11.5px] text-[#121817] placeholder:text-[#6E7775] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-full shrink-0 rounded-full bg-[#121817] px-5 text-[11px] font-medium text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] hover:bg-[#121817]/88 cursor-pointer"
                >
                  Subscribe Now
                </button>
              </div>
              {errorMsg && (
                <p role="alert" className="mt-2.5 text-[11px] text-[#9D2D2D]">
                  {errorMsg}
                </p>
              )}
              {subscribed && (
                <p role="status" className="mt-2.5 text-[11px] text-[#1B3B27]">
                  You&apos;re on the Lucent dispatch list. Expect ingredient notes &amp; new apothecary drops.
                </p>
              )}
            </motion.form>
          </div>

          {/* Right: 3 Structured Navigation Columns */}
          <motion.nav
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_SAFE}
            transition={{ duration: 0.6, delay: 0.12, ease: EXPO_EASE }}
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6 lg:pt-2"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <h3 className="text-[11px] font-semibold text-[#121817]">
                  {col.heading}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-block text-[12px] text-[#6E7775] transition-[color,transform] duration-200 hover:translate-x-0.5 hover:text-[#121817]"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </motion.nav>
        </div>

        {/* Hairline Legal & Trust Bar */}
        <div className="mt-16 flex flex-col items-start justify-between gap-3 border-t border-[#121817]/10 py-6 text-[10.5px] text-[#6E7775] sm:flex-row sm:items-center">
          <p>&copy; {year} Lucent Botanical Dermatology</p>
          <p>Verified Nepal Apothecaries · Full INCI Transparency · Cash on Delivery</p>
        </div>
      </div>

      {/* Grand Finale: Breathable Interactive Giant Wordmark (isolated per-letter reaction) */}
      <div
        ref={wordmarkWrapRef}
        onPointerLeave={() => setActiveLetter(null)}
        className="w-full overflow-hidden pt-6"
      >
        <div
          ref={wordmarkRef}
          aria-label="Lucent"
          className="flex w-full translate-y-[6%] select-none items-baseline justify-center gap-[0.03em] text-[21vw] font-bold leading-[0.82] tracking-[-0.015em] text-[#121817]"
        >
          {WORDMARK_LETTERS.map((char, idx) => {
            const isHovered = activeLetter === idx;

            return (
              <motion.span
                key={`${char}-${idx}`}
                onPointerEnter={() => setActiveLetter(idx)}
                onPointerLeave={() =>
                  setActiveLetter((prev) => (prev === idx ? null : prev))
                }
                onTouchStart={() => setActiveLetter(idx)}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        y: isHovered ? -22 : 0,
                        scale: isHovered ? 1.04 : 1,
                        color: isHovered ? "#1C332E" : "#121817",
                      }
                }
                transition={{
                  type: "spring",
                  stiffness: 380,
                  damping: 24,
                  mass: 0.65,
                }}
                className="inline-block cursor-pointer px-[0.012em] will-change-transform"
              >
                {char}
              </motion.span>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
