/**
 * Canonical design token references mapped to CSS custom properties in globals.css.
 * Do NOT declare local `const C = { ... }` palettes in components or pages.
 * Prefer Tailwind utility classes (`bg-background`, `bg-card`, `text-foreground`, etc.).
 */
export const tokens = {
  color: {
    primary: "var(--primary)",
    primaryDeep: "var(--primary-deep)",
    primarySoft: "var(--primary-soft)",
    primaryGhost: "var(--primary-ghost)",
    accent: "var(--accent)",
    accentGhost: "var(--accent-ghost)",
    bg: "var(--background)",
    bgWarm: "var(--muted)",
    bgCard: "var(--card)",
    text: "var(--foreground)",
    textSecondary: "var(--text-secondary)",
    textMuted: "var(--muted-foreground)",
    border: "var(--border)",
    borderLight: "var(--border-light)",
    success: "var(--status-success-fg)",
    successBg: "var(--status-success-bg)",
    warning: "var(--status-warning-fg)",
    warningBg: "var(--status-warning-bg)",
    error: "var(--status-danger-fg)",
    errorBg: "var(--status-danger-bg)",
    info: "var(--status-info-fg)",
    infoBg: "var(--status-info-bg)",
  },
  font: {
    sans: "var(--font-sans)",
    serif: "var(--font-cormorant)",
    mono: "var(--font-mono)",
  },
} as const;
