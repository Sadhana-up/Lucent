"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  rating: number;
  max?: number;
  size?: number;
  interactive?: boolean;
  onRate?: (rating: number) => void;
  label?: string;
}

export function StarRating({
  rating,
  max = 5,
  size = 15,
  interactive = false,
  onRate,
  label,
}: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const displayRating = interactive && hoverRating > 0 ? hoverRating : rating;

  if (!interactive) {
    return (
      <div
        className="inline-flex items-center gap-0.5"
        role="img"
        aria-label={label ?? `Rated ${rating.toFixed(1)} out of ${max} stars`}
      >
        {Array.from({ length: max }).map((_, i) => {
          const filled = i + 1 <= Math.round(displayRating);
          return (
            <Star
              key={i}
              size={size}
              aria-hidden="true"
              className={cn(
                filled ? "fill-warm-gold text-warm-gold" : "fill-transparent text-border-strong",
              )}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1"
      role="radiogroup"
      aria-label={label ?? "Rating"}
      onMouseLeave={() => setHoverRating(0)}
    >
      {Array.from({ length: max }).map((_, i) => {
        const starValue = i + 1;
        const filled = starValue <= displayRating;
        const checked = Math.round(rating) === starValue;
        return (
          <button
            key={starValue}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`${starValue} ${starValue === 1 ? "star" : "stars"}`}
            onClick={() => onRate?.(starValue)}
            onMouseEnter={() => setHoverRating(starValue)}
            className="inline-flex size-10 items-center justify-center rounded-lg transition-transform duration-150 hover:scale-105 cursor-pointer"
          >
            <Star
              size={size}
              aria-hidden="true"
              className={cn(
                "transition-colors",
                filled ? "fill-warm-gold text-warm-gold" : "fill-transparent text-border-strong",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
