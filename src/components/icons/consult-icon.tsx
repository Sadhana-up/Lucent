import type { SVGProps } from "react";

/**
 * Clinical dermal-botanical diagnostic reticle used for AI Consult actions.
 * Replaces generic sparkle clichés with a crisp 1.75px stroke precision emblem.
 */
export function ConsultIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
      <path d="M11 8v6" />
      <path d="M8 11h6" />
    </svg>
  );
}

/**
 * Minimal botanical leaf-vessel mark for Lucent wordmark and editorial dividers.
 */
export function BotanicalMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 21c4.5 0 8-3.2 8-8.2C20 7.6 15.8 3.5 12 2c-3.8 1.5-8 5.6-8 10.8C4 17.8 7.5 21 12 21Z" />
      <path d="M12 7v14" />
      <path d="M12 13l3.5-2.5" />
      <path d="M12 16l-3.5-2.5" />
    </svg>
  );
}
