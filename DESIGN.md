---
name: Lucent
description: Botanical Editorial Apothecary — unified warm mineral-and-sage design system across buyer storefront, AI consultation, seller hub, and admin console.
colors:
  primary: "#2D5A3D"
  primary-deep: "#1E3D2A"
  primary-soft: "#435B49"
  accent: "#6352CA"
  accent-tint: "#EFECEB"
  bg-canvas: "#FAF6F0"
  bg-warm: "#F5EFEB"
  bg-surface: "#FFFFFF"
  text-primary: "#1A1D21"
  text-secondary: "#4A4E54"
  text-muted: "#656862"
  border-subtle: "#EAE2D9"
  border-strong: "#D6CCC0"
  success: "#2D5A3D"
  warning: "#B45309"
  danger: "#B54A4A"
  info: "#2563EB"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(2.5rem, 4.5vw, 3.75rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  h1-editorial:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(1.875rem, 3vw, 2.75rem)"
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  h1-app:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 2.2vw, 1.875rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  h2:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.01em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
  full: "9999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
  2xl: "3rem"
  3xl: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.bg-surface}"
    rounded: "{rounded.md}"
    padding: "0.625rem 1.25rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
  button-secondary:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "0.625rem 1.25rem"
  card-surface:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "1.25rem"
---
# Design System: Lucent

## Overview

**Creative North Star: "The Botanical Editorial Apothecary"**

Lucent feels like a calm, sunlit apothecary counter paired with a dermatologist's formulation notebook. Warm silk-and-cashmere mineral grounds (`#FAF6F0` and `#F5EFEB`) replace sterile cool grays across every role — storefront, AI consultation, seller hub, and admin console — so the entire marketplace reads as one intentional product.

Visual authority comes from typographic contrast, generous whitespace, disciplined hairline borders (`#EAE2D9`), and restrained botanical sage actions (`#2D5A3D`). Decorative glassmorphism, ambient light blobs, multi-stop button gradients, and bounce curves are rejected in favor of crisp tonal layering, honest photography, and quiet precision.

**Key Characteristics:**
- Warm mineral canvas (`#FAF6F0`) with crisp porcelain (`#FFFFFF`) cards and warm beige hairlines (`#EAE2D9`).
- Editorial serif (`Cormorant Garamond`) reserved for Persuade/Editorial headings; geometric sans (`Plus Jakarta Sans`) for UI, commerce controls, and Operate workspaces; `JetBrains Mono` strictly for order numbers, tracking IDs, and tabular metrics.
- Deep botanical sage (`#2D5A3D`) as the singular primary action color, with AI lavender (`#6352CA`) reserved exclusively for AI skin-consultation signals.
- One shared semantic status palette (`StatusBadge`) across buyer orders, seller shipments, and admin queues.

## Colors

Warm botanical neutrals paired with deep sage and restrained lavender for AI signals, calibrated for WCAG AA contrast (`>=4.5:1` for all body and label text).

### Primary
- **Botanical Sage** (`#2D5A3D`): Primary CTAs, active route indicators, verified purchase/seller accents, and focus outlines.
- **Deep Forest** (`#1E3D2A`): Hover/pressed primary actions and high-contrast editorial ink on warm surfaces.
- **Soft Sage** (`#435B49`): Editorial highlight spans and subtle secondary botanical accents.

### Secondary (AI Signal)
- **AI Lavender** (`#6352CA`): Accessible text and badge foreground exclusively for AI Consult, skin diagnostic indicators, and AI recommendation tags (paired with soft lavender tint `#EFECEB`).

### Neutral
- **Silk Canvas** (`#FAF6F0`): Global page background across storefront, buyer account, seller hub, and admin console.
- **Cashmere Cream** (`#F5EFEB`): Banded editorial sections, table headers, input resting fills, and image frame backdrops.
- **Porcelain Surface** (`#FFFFFF`): Elevated cards, modals, drawers, and dropdown menus.
- **Charcoal Ink** (`#1A1D21`): Primary headings and body copy (`>14:1` contrast on Silk/Porcelain).
- **Slate Ink** (`#4A4E54`): Secondary descriptions and metadata (`>7.5:1` contrast).
- **Warm Stone** (`#656862`): Supporting captions and placeholders (`>=4.7:1` contrast on `#FAF6F0` and `#FFFFFF`, replacing low-contrast `#9CA3AF`/`#9C9C96`).
- **Warm Hairline** (`#EAE2D9`): Standard card, input, and divider border (`1px`).

### Semantic
- **Success** (`#2D5A3D` on `#EDF3EF`): Delivered, verified, in-stock, completed.
- **Warning** (`#9A4A06` on `#FEF5EB`): Pending, low stock, pending verification, return requested.
- **Danger** (`#B54A4A` on `#FBEFEF`): Cancelled, out of stock, destructive actions, validation errors.
- **Info** (`#1D4ED8` on `#EFF6FF`): Confirmed, processing, shipped, in-transit.

### Named Rules
**The One Canvas Rule.** Every route in Lucent — including Cart, Checkout, Orders, Chat, Seller Hub, and Admin Console — sits on `#FAF6F0` Silk Canvas with `#FFFFFF` Porcelain surfaces and `#EAE2D9` borders. Cool `#FAFBFC` and `#E5E7EB` grays are prohibited.
**The AI Lavender Signal Rule.** Lavender (`#6352CA`) appears only on AI Consult badges, AI diagnostic prompts, and AI recommendation attributions — never as a generic status badge for pending orders or stock.

## Typography

**Display / Editorial Font:** `Cormorant Garamond`, Georgia, serif — poised, editorial, high-contrast serif used for Hero display, Storefront page titles (`/shop`, `/shops`, `/shop/[slug]`), and brand wordmark.
**UI / Body Font:** `Plus Jakarta Sans`, system-ui, sans-serif — crisp humanist sans-serif for navigation, product titles, forms, pricing (`tabular-nums`), and Operate workspaces (Checkout, Orders, Account, Seller, Admin).
**Monospace Font:** `JetBrains Mono`, ui-monospace, monospace — loaded via `next/font/google` for order numbers, tracking codes, SKU/audit timestamps, and verification OTPs.

### Hierarchy
- **Display** (`Cormorant Garamond`, 600, `clamp(2.5rem, 4.5vw, 3.75rem)`, line-height `1.08`, tracking `-0.02em`): Hero headlines only.
- **Editorial Page H1** (`Cormorant Garamond`, 600, `clamp(1.875rem, 3vw, 2.75rem)`, line-height `1.12`, tracking `-0.015em`): Storefront discovery pages.
- **App Page H1** (`Plus Jakarta Sans`, 700, `clamp(1.5rem, 2.2vw, 1.875rem)`, line-height `1.2`, tracking `-0.015em`): Task-oriented routes (Cart, Checkout, Orders, Account, Seller, Admin, Chat).
- **Section H2** (`Plus Jakarta Sans` or `Cormorant Garamond` matching page mode, 600, `1.25rem–1.75rem`, line-height `1.25`): Section titles with more margin above (`>=2rem`) than below (`0.75rem–1rem`).
- **Card Title H3** (`Plus Jakarta Sans`, 600, `1rem`, line-height `1.35`): Product titles (2-line clamp max), card headers.
- **Body** (`Plus Jakarta Sans`, 400, `0.9375rem`, line-height `1.6`, max measure `68ch`).
- **Label & Meta** (`Plus Jakarta Sans`, 500–600, `0.75rem–0.8125rem`, line-height `1.4`): Minimum `12px` for all readable labels and captions; never use `9px–10px` body text.

## Layout

- **Content Width:** `max-w-7xl` (`1280px`) for Storefront, Catalog, PDP, and Apothecaries; `max-w-6xl` (`1152px`) for Checkout, Orders, Wishlist, Routine, and Account; full-bleed responsive workspace shell (`256px` sidebar on `lg+` + fluid main) for Seller Hub and Admin Console.
- **Gutters:** `16px` mobile (`320px–639px`), `24px` tablet (`640px–1023px`), `32px` desktop (`1024px+`).
- **Breakpoints:** Tested across `320px`, `360px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px`. Zero horizontal overflow (`scrollWidth <= clientWidth`) is an invariant on every route.
- **Spacing Rhythm:** `4px` base unit (`4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96`).

## Elevation & Depth

Tonal layering and `1px solid #EAE2D9` borders define static hierarchy. Shadows are reserved strictly for interactive hover lift (opt-in only) and floating overlays (dropdowns, dialogs, drawers, toasts).

**Shadow Vocabulary:**
- `shadow-xs` (`0 1px 2px rgba(26, 29, 33, 0.04)`): Subtle interactive buttons and inputs.
- `shadow-card-hover` (`0 12px 28px -8px rgba(26, 29, 33, 0.08), 0 2px 6px -2px rgba(26, 29, 33, 0.04)`): Applied only to clickable `interactive` cards on hover.
- `shadow-overlay` (`0 20px 48px -12px rgba(26, 29, 33, 0.16), 0 4px 12px -2px rgba(26, 29, 33, 0.06)`): Modals, popovers, drawers, and toast notifications.

## Shapes

- **Cards & Panels:** `16px` (`rounded-2xl`) with `1px solid #EAE2D9`.
- **Buttons, Inputs, Selects:** `12px` (`rounded-xl`), minimum `44px` height on touch/mobile controls.
- **Dialogs & Drawers:** `20px` (`rounded-[20px]` / `rounded-2xl` on desktop, bottom-sheet or full drawer on mobile).
- **Pills & Badges:** `9999px` (`rounded-full`) for status badges, filter chips, and icon buttons.

## Components

- **Button / LinkButton:** Single source of truth in `src/components/ui/button.tsx` supporting `default`, `secondary`, `outline`, `ghost`, `destructive`, `accent`, and `link` variants, sizes `sm` (`36px` compact desktop), `default` (`44px` accessible touch standard), `lg` (`48px`), and `icon` (`44x44px`). Never nested inside `<Link>`.
- **Field / Input / Select / Textarea:** Shared accessible form controls with automatic `id`/`htmlFor`, `aria-invalid`, `aria-describedby` error/hint linkage, `44px` minimum height, and `2px solid #2D5A3D` `:focus-visible` outline.
- **StatusBadge:** Single shared semantic status badge driven by `ORDER_STATUS_META`, `PAYMENT_STATUS_META`, `REFUND_STATUS_META`, `FULFILLMENT_STATUS_META`, and `PRODUCT_STATUS_META`.
- **ProductCard:** Clean 4:5 or 4:3 image container, independent `44px` wishlist toggle button, verified seller line, 2-line title, rating or "New", single-line `tabular-nums` price + discount, stock badge, and optional Quick Add action.
- **Dialog & Drawer:** Accessible modal/drawer with `role="dialog"`, `aria-modal="true"`, Escape dismissal, focus trap, scroll lock, and focus restoration.
- **Toast:** Global `ToastProvider` (`aria-live="polite"`) supporting success, error, info, and Undo actions.

## Do's and Don'ts

### Do:
- **Do** use semantic CSS variables (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`) mapped in `src/app/globals.css`.
- **Do** use `exponential deceleration` (`cubic-bezier(0.16, 1, 0.3, 1)`) and wrap Framer Motion in `<MotionConfig reducedMotion="user">`.
- **Do** ensure every interactive control has a visible `:focus-visible` ring, an accessible name, and `>=44px` hit target on mobile.
- **Do** format all prices with `tabular-nums` and `whitespace-nowrap` (`NPR 1,250.00` or `NPR 1,250`), dates via `formatDate`, and statuses via `src/lib/format.ts`.

### Don't:
- **Don't** declare local `const C = { ... }` color objects or raw hex literals in page or component files.
- **Don't** nest `<Button>` inside `<Link>` or place clickable `<div>` / `<img>` elements without button/link semantics.
- **Don't** use bounce easings (`cubic-bezier(0.34, 1.56, 0.64, 1)`), gradient text, floating ambient blobs, or invisible-by-default `whileInView` sections.
- **Don't** invent ratings, seller bios, product specs, or customer proof that are absent from the database.
