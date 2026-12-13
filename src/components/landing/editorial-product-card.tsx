"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLandingMotion } from "./smooth-scroll-provider";
import type { LandingProduct } from "./types";

gsap.registerPlugin(ScrollTrigger);

const EXPO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface EditorialProductCardProps {
  product: LandingProduct;
  aspect?: "5/7" | "5/6";
  index?: number;
}

export function EditorialProductCard({
  product,
  aspect = "5/7",
  index = 0,
}: EditorialProductCardProps) {
  const { prefersReducedMotion } = useLandingMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const primaryWrapRef = useRef<HTMLDivElement>(null);
  const secondaryWrapRef = useRef<HTMLDivElement>(null);
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const primaryImg =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;
  const secondaryImg =
    product.images.find((img) => img.url !== primaryImg?.url) ?? null;

  const primarySrc =
    !primaryFailed && primaryImg?.url
      ? primaryImg.url
      : "/placeholder-product.svg";
  const secondarySrc =
    !secondaryFailed && secondaryImg?.url ? secondaryImg.url : null;

  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;
  const effectivePrice = hasDiscount ? product.discountPrice! : product.price;

  const subtitle = [product.seller?.storeName, product.category?.name]
    .filter(Boolean)
    .join(" · ");

  // Alternate slide direction per card: even = left-to-right, odd = right-to-left
  const slideFromLeft = index % 2 === 0;

  useEffect(() => {
    if (prefersReducedMotion) return;
    const triggerEl = frameRef.current;
    const primaryEl = primaryWrapRef.current;
    const secondaryEl = secondaryWrapRef.current;
    if (!triggerEl || !primaryEl) return;

    const ctx = gsap.context(() => {
      // Gentle vertical parallax + zoom settle on the primary image
      gsap.fromTo(
        primaryEl,
        { yPercent: -5, scale: 1.09 },
        {
          yPercent: 5,
          scale: 1.01,
          ease: "none",
          scrollTrigger: {
            trigger: triggerEl,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6,
          },
        }
      );

      // Scroll-triggered horizontal slider between image 1 & image 2 (left<->right)
      if (secondaryEl) {
        const startX = slideFromLeft ? -102 : 102;
        gsap.fromTo(
          secondaryEl,
          { xPercent: startX },
          {
            xPercent: 0,
            ease: "power2.inOut",
            scrollTrigger: {
              trigger: triggerEl,
              start: "top 68%",
              end: "center 36%",
              scrub: 0.75,
            },
          }
        );
      }
    }, frameRef);

    return () => ctx.revert();
  }, [prefersReducedMotion, slideFromLeft]);

  return (
    <motion.article
      initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{
        duration: 0.65,
        delay: Math.min((index % 4) * 0.08, 0.24),
        ease: EXPO_EASE,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group rounded-none"
    >
      <Link href={`/shop/${product.slug}`} className="block">
        <div
          ref={frameRef}
          className={cn(
            "relative w-full overflow-hidden rounded-none bg-[#E6ECEC]",
            aspect === "5/7" ? "aspect-[5/7]" : "aspect-[5/6]"
          )}
        >
          {/* Primary Image Layer */}
          <div
            ref={primaryWrapRef}
            className="absolute inset-x-0 -top-[6%] h-[112%] w-full will-change-transform"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={primarySrc}
              alt={primaryImg?.altText || product.title}
              loading="lazy"
              onError={() => setPrimaryFailed(true)}
              className={cn(
                "size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                isHovered && "scale-105"
              )}
            />
          </div>

          {/* Secondary Image Scroll-Driven Horizontal Slider Layer */}
          {secondarySrc && (
            <div
              ref={secondaryWrapRef}
              className="pointer-events-none absolute inset-0 size-full overflow-hidden will-change-transform"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={secondarySrc}
                alt={`${product.title} alternate view`}
                loading="lazy"
                onError={() => setSecondaryFailed(true)}
                className={cn(
                  "size-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  // On hover, slide back slightly to peek primary image & create tactile interaction
                  isHovered ? "scale-105 opacity-0" : "scale-100 opacity-100"
                )}
              />
            </div>
          )}
        </div>

        <div className="mt-3.5 text-left">
          <h3 className="text-[14px] font-medium leading-[1.3] text-[#121817] transition-opacity group-hover:opacity-75">
            {product.title}
          </h3>
          {subtitle && (
            <p className="mt-1 truncate text-[11px] leading-[1.35] text-[#6E7775]">
              {subtitle}
            </p>
          )}
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[11px] font-semibold tabular-nums text-[#121817]">
              {formatCurrency(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-[10.5px] tabular-nums text-[#6E7775] line-through">
                {formatCurrency(product.price)}
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
