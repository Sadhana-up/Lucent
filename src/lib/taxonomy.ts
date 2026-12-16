export interface TaxonomyOption {
  id: string;
  label: string;
  shortLabel?: string;
  description?: string;
  aliases: string[];
}

export const CANONICAL_SKIN_TYPES: TaxonomyOption[] = [
  {
    id: "normal",
    label: "Normal",
    description: "Well-balanced, rarely feels tight or overly shiny",
    aliases: ["normal", "balanced"],
  },
  {
    id: "dry",
    label: "Dry",
    description: "Feels tight, flaky patches, needs deep barrier nourishment",
    aliases: ["dry", "dehydrated", "very dry"],
  },
  {
    id: "oily",
    label: "Oily",
    description: "Visible shine through the day and congestion-prone pores",
    aliases: ["oily", "sebum", "acne-prone", "blemish-prone"],
  },
  {
    id: "combination",
    label: "Combination",
    description: "Oily T-zone (forehead, nose, chin) with drier cheeks",
    aliases: ["combination", "combo"],
  },
  {
    id: "sensitive",
    label: "Sensitive",
    description: "Reactive, prone to redness, stinging, or barrier stress",
    aliases: ["sensitive", "reactive", "eczema-prone"],
  },
];

export const CANONICAL_SKIN_CONCERNS: TaxonomyOption[] = [
  {
    id: "acne",
    label: "Acne & Breakouts",
    shortLabel: "Acne",
    aliases: ["acne", "breakouts", "blemishes", "acne & breakouts", "acne & blemishes", "pimples"],
  },
  {
    id: "hyperpigmentation",
    label: "Hyperpigmentation & Dark Spots",
    shortLabel: "Dark Spots",
    aliases: ["hyperpigmentation", "dark spots", "uneven tone", "melasma", "hyperpigmentation & dark spots", "post-acne marks"],
  },
  {
    id: "dryness",
    label: "Dryness & Dehydration",
    shortLabel: "Hydration",
    aliases: ["dryness", "dehydration", "dryness & dehydration", "dehydration & dryness", "flakiness", "hydration"],
  },
  {
    id: "aging",
    label: "Fine Lines & Firmness",
    shortLabel: "Fine Lines",
    aliases: ["aging", "anti-aging", "fine lines", "wrinkles", "fine lines & wrinkles", "anti-aging & fine lines", "firmness"],
  },
  {
    id: "redness",
    label: "Redness & Sensitivity",
    shortLabel: "Redness",
    aliases: ["redness", "sensitivity", "rosacea", "irritation", "redness & sensitivity", "redness & rosacea", "eczema"],
  },
  {
    id: "pores",
    label: "Enlarged Pores",
    shortLabel: "Pores",
    aliases: ["pores", "enlarged pores", "congestion", "blackheads"],
  },
  {
    id: "texture",
    label: "Uneven Texture",
    shortLabel: "Texture",
    aliases: ["texture", "uneven texture", "roughness", "rough, dry, textured body skin"],
  },
  {
    id: "dullness",
    label: "Dullness & Lack of Glow",
    shortLabel: "Dullness",
    aliases: ["dullness", "lack of glow", "dullness & lack of glow", "radiance"],
  },
  {
    id: "barrier",
    label: "Barrier Repair",
    shortLabel: "Barrier",
    aliases: ["barrier", "barrier damage", "barrier support", "barrier repair"],
  },
  {
    id: "oiliness",
    label: "Excess Oil & Shine",
    shortLabel: "Oil Control",
    aliases: ["oiliness", "excess oil", "shine", "sebum"],
  },
];

const SKIN_TYPE_MAP = new Map(CANONICAL_SKIN_TYPES.map((item) => [item.id, item]));
const SKIN_CONCERN_MAP = new Map(CANONICAL_SKIN_CONCERNS.map((item) => [item.id, item]));

export function normalizeSkinType(value?: string | null): string {
  if (!value) return "";
  const cleaned = value.trim().toLowerCase();
  if (!cleaned || cleaned === "unknown" || cleaned === "all" || cleaned === "all skin types") {
    return cleaned === "all" || cleaned === "all skin types" ? "all" : "";
  }
  if (SKIN_TYPE_MAP.has(cleaned)) return cleaned;
  for (const option of CANONICAL_SKIN_TYPES) {
    if (option.aliases.some((alias) => cleaned.includes(alias))) {
      return option.id;
    }
  }
  return "";
}

export function parseSkinTypeList(value?: string | null): string[] {
  if (!value) return [];
  const raw = value.trim().toLowerCase();
  if (!raw) return [];
  if (raw === "all" || raw === "all skin types") return ["all"];

  const tokens = raw
    .split(/[,/|]+/)
    .map((part) => normalizeSkinType(part))
    .filter(Boolean);

  if (tokens.length === 0) {
    const single = normalizeSkinType(raw);
    return single ? [single] : [];
  }
  return Array.from(new Set(tokens));
}

export function formatSkinTypeLabel(value?: string | null): string {
  if (!value) return "";
  const raw = value.trim().toLowerCase();
  if (!raw) return "";
  if (raw === "all" || raw === "all skin types") return "All Skin Types";

  const normalized = parseSkinTypeList(raw);
  if (normalized.length === 0) {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" · ");
  }
  if (normalized.includes("all")) return "All Skin Types";
  return normalized
    .slice(0, 2)
    .map((id) => SKIN_TYPE_MAP.get(id)?.label ?? id)
    .join(" · ");
}

export function normalizeSkinConcern(value?: string | null): string | null {
  if (!value) return null;
  const cleaned = value.trim().toLowerCase();
  if (!cleaned) return null;
  if (SKIN_CONCERN_MAP.has(cleaned)) return cleaned;
  for (const option of CANONICAL_SKIN_CONCERNS) {
    if (option.aliases.some((alias) => cleaned === alias || cleaned.includes(alias))) {
      return option.id;
    }
  }
  return null;
}

export function parseSkinConcerns(value?: string | string[] | null): string[] {
  if (!value) return [];
  const parts = Array.isArray(value)
    ? value
    : value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

  const ids: string[] = [];
  for (const part of parts) {
    const normalized = normalizeSkinConcern(part);
    if (normalized && !ids.includes(normalized)) {
      ids.push(normalized);
    }
  }
  return ids;
}

export function formatSkinConcernLabel(idOrRaw: string, short = false): string {
  const normalized = normalizeSkinConcern(idOrRaw);
  if (!normalized) {
    const trimmed = idOrRaw.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : "";
  }
  const entry = SKIN_CONCERN_MAP.get(normalized);
  if (!entry) return idOrRaw;
  return short ? (entry.shortLabel ?? entry.label) : entry.label;
}

export function serializeSkinConcerns(idsOrLabels: string[]): string {
  return parseSkinConcerns(idsOrLabels).join(", ");
}

export function getConcernSearchTerms(concernId: string): string[] {
  const entry = SKIN_CONCERN_MAP.get(concernId.toLowerCase());
  if (!entry) return [concernId];
  return Array.from(new Set([entry.id, ...entry.aliases]));
}
