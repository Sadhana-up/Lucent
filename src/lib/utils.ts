import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number | string): string {
  // Prisma Decimal values arrive as strings over JSON; coerce before formatting.
  return `NPR ${Number(amount).toFixed(2)}`
}

export function validateNepaliPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, "")
  const nepaliPhoneRegex = /^(\+977)?[9][6-8]\d{8}$/
  return nepaliPhoneRegex.test(cleaned)
}

export function getPhoneValidationError(phone: string): string | null {
  if (!phone.trim()) return "Phone number is required"
  if (!validateNepaliPhone(phone)) {
    return "Enter a valid Nepali phone number (e.g., +977-98XXXXXXXX or 98XXXXXXXX)"
  }
  return null
}

export const NEPAL_PROVINCES = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
];

export function getProvinceOptions(value?: string | null): string[] {
  const provinces: string[] = [...NEPAL_PROVINCES];
  if (value && !provinces.includes(value)) return [value, ...provinces];
  return provinces;
}

export const MAX_PRODUCT_PRICE = 10_000_000
export const MAX_STOCK_QUANTITY = 1_000_000

/** Strict integer parser: rejects NaN, decimals, booleans and malformed strings. */
export function parseInteger(
  value: unknown,
  opts: { min?: number; max?: number } = {},
): number | null {
  let parsed: number
  if (typeof value === "number") {
    parsed = value
  } else if (typeof value === "string" && /^[+-]?\d+$/.test(value.trim())) {
    parsed = Number(value.trim())
  } else {
    return null
  }
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) return null
  if (opts.min !== undefined && parsed < opts.min) return null
  if (opts.max !== undefined && parsed > opts.max) return null
  return parsed
}

export function parseStockQuantity(value: unknown): number | null {
  return parseInteger(value, { min: 0, max: MAX_STOCK_QUANTITY })
}

export function parseQuantity(
  value: unknown,
  opts: { min?: number; max?: number } = {},
): number | null {
  return parseInteger(value, { min: opts.min ?? 1, max: opts.max ?? 20 })
}

export function parsePrice(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null
  if (typeof value === "string" && value.trim() === "") return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_PRODUCT_PRICE) return null
  return Math.round(parsed * 100) / 100
}

export function parsePagination(
  searchParams: URLSearchParams,
  opts: { defaultLimit?: number; maxLimit?: number } = {},
): { page: number; limit: number; skip: number } | null {
  const defaultLimit = opts.defaultLimit ?? 20
  const maxLimit = opts.maxLimit ?? 100
  const rawPage = searchParams.get("page")
  const rawLimit = searchParams.get("limit")
  const page = rawPage === null || rawPage === "" ? 1 : parseInteger(rawPage, { min: 1 })
  if (page === null) return null
  if (page > 10_000) return null
  let limit = rawLimit === null || rawLimit === "" ? defaultLimit : parseInteger(rawLimit, { min: 1 })
  if (limit === null) return null
  if (limit > maxLimit) limit = maxLimit
  return { page, limit, skip: (page - 1) * limit }
}

/** Product images must come from our validated upload store or bundled seed assets. */
export function isValidProductImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  const url = value.trim()
  if (url.length === 0 || url.length > 500) return false
  if (/^\/uploads\/[a-f0-9]{32}\.webp$/.test(url)) return true
  return /^\/seed\/[A-Za-z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(url) && !url.includes("..")
}
