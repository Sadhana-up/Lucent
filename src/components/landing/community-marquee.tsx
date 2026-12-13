"use client";

import { motion } from "framer-motion";
import { Star } from "lucide-react";
import { BlurRevealText } from "./motion-primitives";
import { useLandingMotion } from "./smooth-scroll-provider";

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const VIEWPORT_SAFE = { once: true, amount: "some" as const };

const TESTIMONIALS = [
  {
    name: "Aarushi Shrestha",
    location: "Kathmandu",
    quote:
      "The conflict check caught my AHA serum overlapping with retinol on the same night. My barrier calmed down in ten days.",
    image: "/images/editorial/testimonial-1.jpg",
  },
  {
    name: "Prakriti Gurung",
    location: "Pokhara",
    quote:
      "Seeing full INCI percentages before ordering changed how I shop. Every apothecary I tried here arrived sealed and fresh.",
    image: "/images/editorial/testimonial-2.jpg",
  },
  {
    name: "Nabin Adhikari",
    location: "Lalitpur",
    quote:
      "Pin-drop delivery in Patan actually works without three phone calls, and Cash on Delivery makes testing a new lab effortless.",
    image: "/images/editorial/testimonial-3.jpg",
  },
  {
    name: "Sreya Maharjan",
    location: "Bhaktapur",
    quote:
      "AI Consult translated my dry-patch flare-ups into a four-step hydrating ritual instead of pushing ten unnecessary bottles.",
    image: "/images/editorial/testimonial-4.jpg",
  },
  {
    name: "Anisha Thapa",
    location: "Chitwan",
    quote:
      "Knowing each studio is manually vetted gives me peace of mind. My niacinamide and ceramide routine finally feels consistent.",
    image: "/images/editorial/testimonial-5.jpg",
  },
  {
    name: "Kabita Lama",
    location: "Biratnagar",
    quote:
      "The AM/PM cadence builder keeps my sunscreen and barrier cream organized without guesswork or irritation.",
    image: "/images/editorial/testimonial-6.jpg",
  },
];

export function CommunityMarquee() {
  const { prefersReducedMotion } = useLandingMotion();
  const cards = [...TESTIMONIALS, ...TESTIMONIALS];

  return (
    <section
      aria-label="Community voices across Nepal"
      className="overflow-hidden bg-[#0B0D0C] py-24 text-white lg:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-6 text-center">
        {/* Centered Outline Rating Pill */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_SAFE}
          transition={{ duration: 0.55, ease: EXPO_EASE }}
          className="inline-flex items-center gap-2.5 rounded-full border border-white/25 px-4 py-1.5 text-[10.5px] text-white/90"
        >
          <span className="inline-flex items-center gap-0.5 text-white" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="size-2.5 fill-white" />
            ))}
          </span>
          <span className="font-semibold tabular-nums">4.8</span>
          <span className="text-white/35" aria-hidden="true">
            |
          </span>
          <span className="text-[#A9B2AF]">Routine Builders Across Nepal</span>
        </motion.div>

        <BlurRevealText
          as="h2"
          delayMs={60}
          className="mt-6 text-[clamp(34px,3.8vw,50px)] font-normal tracking-[-0.025em] leading-[1.02]"
        >
          They Talk About it
          <br />
          Better{" "}
          <span className="font-serif italic text-[1.08em] leading-[0.94]">
            Than We Do.
          </span>
        </BlurRevealText>
      </div>

      {/* Continuous Seamless Horizontal Infinite Marquee */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT_SAFE}
        transition={{ duration: 0.75, delay: 0.1, ease: EXPO_EASE }}
        className="lucent-marquee-wrap mt-14 w-full overflow-hidden"
      >
        <div className="lucent-marquee-track gap-[18px]">
          {cards.map((item, idx) => (
            <article
              key={`${item.name}-${idx}`}
              className="group relative aspect-[5/8] w-[220px] shrink-0 overflow-hidden rounded-none bg-[#192221] sm:w-[250px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt={`${item.name} from ${item.location}`}
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 text-left transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[#0B0D0C]">
                    <Star className="size-2.5 fill-[#0B0D0C]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-medium text-white">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-white/70">{item.location}</p>
                  </div>
                </div>
                <p className="mt-3 text-[13.5px] leading-[1.42] text-white/95">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>
            </article>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
