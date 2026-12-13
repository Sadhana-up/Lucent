"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";
import { SmoothScrollProvider } from "@/components/landing/smooth-scroll-provider";
import { HeroScrollCanvas } from "@/components/landing/hero-scroll-canvas";
import { EditorialProductCard } from "@/components/landing/editorial-product-card";
import {
  EditorialSplitSection,
  FormulationCharterSection,
} from "@/components/landing/editorial-split-and-charter";
import { MaskedBottleReveal } from "@/components/landing/masked-bottle-reveal";
import { AiInsightsBand } from "@/components/landing/ai-insights-band";
import { WhatMakesDifferent } from "@/components/landing/what-makes-different";
import { CommunityMarquee } from "@/components/landing/community-marquee";
import { EditorialFooter } from "@/components/landing/editorial-footer";
import { BlurRevealText } from "@/components/landing/motion-primitives";
import type { LandingProduct, LandingShop } from "@/components/landing/types";

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface HomeClientProps {
  featuredProducts: LandingProduct[];
  dailyEssentials?: LandingProduct[];
  verifiedShops: LandingShop[];
}

const FALLBACK_ESSENTIALS = [
  {
    title: "Daily Barrier Cleanser",
    subtitle: "Gentle non-stripping ritual · Shop catalog",
    image: "/images/editorial/essential-fallback-1.jpg",
    href: "/shop",
  },
  {
    title: "Ceramide Recovery Cream",
    subtitle: "Overnight barrier seal · Shop catalog",
    image: "/images/editorial/essential-fallback-2.jpg",
    href: "/shop",
  },
  {
    title: "Botanical Hydrating Mist",
    subtitle: "Soothing prep layer · Shop catalog",
    image: "/images/editorial/essential-fallback-3.jpg",
    href: "/shop",
  },
  {
    title: "Mineral Daily Defense SPF",
    subtitle: "Broad-spectrum morning step · Shop catalog",
    image: "/images/editorial/essential-fallback-4.jpg",
    href: "/shop",
  },
];

export function HomeClient({
  featuredProducts,
  dailyEssentials = [],
  verifiedShops,
}: HomeClientProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  useEffect(() => {
    if (session?.user) {
      const role = (session.user as { role?: string }).role;
      if (role === "admin") router.push("/admin");
      else if (role === "seller") router.push("/seller");
    }
  }, [session, router]);

  const essentialsList =
    dailyEssentials.length > 0 ? dailyEssentials : featuredProducts;
  const fallbackSlotsNeeded = Math.max(0, 9 - essentialsList.length);
  const fallbackCards = Array.from(
    { length: fallbackSlotsNeeded },
    (_, i) => FALLBACK_ESSENTIALS[i % FALLBACK_ESSENTIALS.length]
  );

  return (
    <SmoothScrollProvider>
      <div className="lucent-landing min-h-screen bg-[#F0FAFB] text-[#121817]">
        <main id="main-content">
          {/* 1. Overlay Hero Header + Scroll-Scrubbed Canvas Hero */}
          <HeroScrollCanvas isAuthenticated={Boolean(session?.user)} />

          {/* 2. Featured Formulations (#F0FAFB, hard cut from Hero) */}
          <section
            aria-label="Featured Formulations"
            className="bg-[#F0FAFB] py-24 lg:py-32"
          >
            <div className="mx-auto max-w-[1280px] px-6">
              <div className="mx-auto max-w-[440px] text-center">
                <BlurRevealText
                  as="h2"
                  className="text-[clamp(32px,3.4vw,46px)] font-normal tracking-[-0.025em] leading-[1.02] text-[#121817]"
                >
                  Featured{" "}
                  <span className="font-serif italic text-[1.08em] leading-[0.94]">
                    Formulations.
                  </span>
                </BlurRevealText>
                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: 0.08, ease: EXPO_EASE }}
                  className="mt-4 text-[11px] leading-[1.6] text-[#6E7775]"
                >
                  Small-batch serums, gentle cleansers, and barrier-support creams with every
                  active concentration disclosed up front.
                </motion.p>
              </div>

              {featuredProducts.length > 0 && (
                <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {featuredProducts.map((product, idx) => (
                    <EditorialProductCard
                      key={product.id}
                      product={product}
                      aspect="5/7"
                      index={idx}
                    />
                  ))}
                </div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.55, delay: 0.12, ease: EXPO_EASE }}
                className="mt-14 text-center"
              >
                <Link
                  href="/shop"
                  className="inline-flex items-center rounded-full bg-[#121817] px-6 py-2.5 text-[11px] font-medium text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] hover:bg-[#121817]/88"
                >
                  See More Products
                </Link>
              </motion.div>
            </div>
          </section>

          {/* 3. 50/50 Editorial Split — "More Than Skincare / It's Self-Care." */}
          <EditorialSplitSection />

          {/* 4. Your Daily Essentials (#F0FAFB, Sticky Left Column + 3x3 Grid) */}
          <section
            id="daily-essentials"
            aria-label="Your Daily Essentials"
            className="bg-[#F0FAFB] py-24 lg:py-32"
          >
            <div className="mx-auto max-w-[1280px] px-6">
              <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
                <div className="lg:col-span-4 lg:sticky lg:top-14 lg:self-start">
                  <BlurRevealText
                    as="h2"
                    className="text-[clamp(32px,3.4vw,46px)] font-normal tracking-[-0.025em] leading-[1.02] text-[#121817]"
                  >
                    Your Daily
                    <br />
                    <span className="font-serif italic text-[1.08em] leading-[0.94]">
                      Essentials.
                    </span>
                  </BlurRevealText>

                  <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.55, delay: 0.08, ease: EXPO_EASE }}
                    className="mt-4 max-w-[270px] text-[11px] leading-[1.6] text-[#6E7775]"
                  >
                    Layer cleansers, targeted serums, and daily SPF with automatic AM/PM conflict
                    protection.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.55, delay: 0.14, ease: EXPO_EASE }}
                    className="mt-7"
                  >
                    <Link
                      href="/shop/routine"
                      className="inline-flex items-center rounded-full bg-[#121817] px-6 py-2.5 text-[11px] font-medium text-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02] hover:bg-[#121817]/88"
                    >
                      Build Your Routine
                    </Link>
                  </motion.div>
                </div>

                <div className="lg:col-span-8">
                  <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 md:grid-cols-3">
                    {essentialsList.map((product, idx) => (
                      <EditorialProductCard
                        key={`essential-${product.id}`}
                        product={product}
                        aspect="5/6"
                        index={idx}
                      />
                    ))}

                    {fallbackCards.map((item, idx) => (
                      <motion.article
                        key={`fallback-${idx}`}
                        initial={{ opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: "some" }}
                        transition={{
                          duration: 0.6,
                          delay: Math.min((idx % 3) * 0.08, 0.2),
                          ease: EXPO_EASE,
                        }}
                        className="group rounded-none"
                      >
                        <Link href={item.href} className="block">
                          <div className="relative aspect-[5/6] w-full overflow-hidden rounded-none bg-[#E6ECEC]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image}
                              alt={item.title}
                              loading="lazy"
                              className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                            />
                          </div>
                          <div className="mt-3.5 text-left">
                            <h3 className="text-[14px] font-medium leading-[1.3] text-[#121817]">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-[11px] leading-[1.35] text-[#6E7775]">
                              {item.subtitle}
                            </p>
                          </div>
                        </Link>
                      </motion.article>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Masked Scroll-Zoom Reveal — "Smart Skin Checking, Smarter Care." */}
          <MaskedBottleReveal />

          {/* 6. AI-Powered Insights Panel (#1C332E Deep Teal + Botanical Edge Art) */}
          <AiInsightsBand />

          {/* 7. What Makes Us Different? (#0B0D0C Pinned Horizontal Columns + Always-Visible Photos) */}
          <WhatMakesDifferent />

          {/* 8. Formulation Charter & Verified Apothecaries (#F0FAFB) */}
          <FormulationCharterSection verifiedShops={verifiedShops} />

          {/* 9. Community Voices Marquee (#0B0D0C) */}
          <CommunityMarquee />
        </main>

        {/* 10. Footer CTA + Giant Interactive Wordmark (#F0FAFB) */}
        <EditorialFooter />
      </div>
    </SmoothScrollProvider>
  );
}
