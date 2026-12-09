import { prisma } from "@/lib/prisma";

// ── Tunables ─────────────────────────────────────────────────────────────────
const DEFAULT_LIMIT = 12;
const MAX_SEEDS = 40;
const RECENT_DAYS = 90;
// blend weights; content + collaborative are 0 for anonymous users
const W_POPULARITY = 1.0;
const W_CONTENT = 2.5;
const W_COLLAB = 3.0;

export type Recommendation = {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  image: string | null;
  category: string | null;
  avgRating: number | null;
  reviewCount: number;
  score: number;
  reasons: string[];
};

type ProductRow = {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice: number | null;
  skinType: string | null;
  skinConcerns: string | null;
  ingredients: string | null;
  createdAt: Date;
  category: { name: string; slug: string } | null;
  images: { url: string }[];
  reviews: { rating: number }[];
};

type Profile = { skinType?: string | null; skinConcerns?: string | null };

function tokenize(value?: string | null): Set<string> {
  if (!value) return new Set();
  return new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 1),
  );
}

function avgRating(reviews: { rating: number }[]): number | null {
  if (reviews.length === 0) return null;
  return parseFloat((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1));
}

async function loadCandidates(): Promise<ProductRow[]> {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE", deletedAt: null, seller: { isVerified: true } },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      category: { select: { name: true, slug: true } },
      reviews: { select: { rating: true }, where: { createdAt: { gte: since } } },
    },
  });
  return products.map((p) => ({
    ...p,
    price: Number(p.price),
    discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
  }));
}

/** Product ids the user has meaningfully interacted with (seeds for item-item). */
async function loadSeeds(userId: string): Promise<{ ids: string[]; products: ProductRow[] }> {
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const [orders, wishlist, activity] = await Promise.all([
    prisma.orderItem.findMany({
      where: { order: { customerId: userId } },
      select: { productId: true },
      orderBy: { createdAt: "desc" },
      take: MAX_SEEDS,
    }),
    prisma.wishlist.findMany({
      where: { userId },
      select: { productId: true },
      orderBy: { createdAt: "desc" },
      take: MAX_SEEDS,
    }),
    prisma.activityEvent.findMany({
      where: {
        userId,
        productId: { not: null },
        type: { in: ["PURCHASE", "ADD_TO_CART", "WISHLIST", "VIEW"] },
        createdAt: { gte: since },
      },
      select: { productId: true },
      orderBy: { createdAt: "desc" },
      take: MAX_SEEDS,
    }),
  ]);

  const ids = [
    ...new Set(
      [...orders, ...wishlist, ...activity]
        .map((r) => r.productId)
        .filter((id): id is string => Boolean(id)),
    ),
  ].slice(0, MAX_SEEDS);

  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      skinType: true,
      skinConcerns: true,
      ingredients: true,
      category: { select: { name: true, slug: true } },
    },
  });

  return { ids, products: products as ProductRow[] };
}

/** Popularity: log-scaled review count weighted by rating, plus recency freshness. */
function popularityScore(p: ProductRow, purchaseCounts: Map<string, number>): number {
  const reviewCount = p.reviews.length;
  const rating = avgRating(p.reviews) ?? 0;
  const purchases = purchaseCounts.get(p.id) ?? 0;
  const freshness = Math.exp(-(Date.now() - p.createdAt.getTime()) / (RECENT_DAYS * 24 * 60 * 60 * 1000));
  return Math.log1p(reviewCount) * (1 + rating / 5) + Math.log1p(purchases) + 0.2 * freshness;
}

/** Content affinity: skin profile + ingredient overlap with what the user already likes. */
function contentScore(p: ProductRow, profile: Profile, seedProducts: ProductRow[]): number {
  let score = 0;
  const pSkin = tokenize(p.skinType);
  const pConcerns = tokenize(p.skinConcerns);
  const pIngredients = tokenize(p.ingredients);

  const skin = tokenize(profile.skinType);
  for (const s of skin) if (pSkin.has(s)) score += 3;

  const concerns = tokenize(profile.skinConcerns);
  for (const c of concerns) if (pConcerns.has(c)) score += 1;

  for (const seed of seedProducts) {
    const sIngredients = tokenize(seed.ingredients);
    for (const ing of pIngredients) if (sIngredients.has(ing)) score += 0.5;
    const sConcerns = tokenize(seed.skinConcerns);
    for (const c of pConcerns) if (sConcerns.has(c)) score += 0.5;
    if (seed.category && p.category && seed.category.slug === p.category.slug) score += 0.5;
  }
  return score;
}

/**
 * Item-item collaborative filtering: co-occurrence of seed products with others
 * in the same order or the same user's wishlist.
 */
async function collaborativeScores(
  seedIds: string[],
): Promise<Map<string, number>> {
  const scores = new Map<string, number>();
  if (seedIds.length === 0) return scores;

  const [orderItems, wishlists] = await Promise.all([
    prisma.orderItem.findMany({
      where: { productId: { in: seedIds } },
      select: { orderId: true },
    }),
    prisma.wishlist.findMany({
      where: { productId: { in: seedIds } },
      select: { userId: true },
    }),
  ]);

  const orderIds = [...new Set(orderItems.map((o) => o.orderId))];
  const userIds = [...new Set(wishlists.map((w) => w.userId))];

  const [coOrders, coWishlists] = await Promise.all([
    orderIds.length
      ? prisma.orderItem.findMany({
          where: { orderId: { in: orderIds }, productId: { notIn: seedIds } },
          select: { productId: true },
        })
      : Promise.resolve([]),
    userIds.length
      ? prisma.wishlist.findMany({
          where: { userId: { in: userIds }, productId: { notIn: seedIds } },
          select: { productId: true },
        })
      : Promise.resolve([]),
  ]);

  for (const item of coOrders) {
    scores.set(item.productId, (scores.get(item.productId) ?? 0) + 3);
  }
  for (const item of coWishlists) {
    scores.set(item.productId, (scores.get(item.productId) ?? 0) + 1.5);
  }
  return scores;
}

export async function getRecommendations(
  userId: string | null,
  limit = DEFAULT_LIMIT,
): Promise<Recommendation[]> {
  const [candidates, profile, purchaseCounts] = await Promise.all([
    loadCandidates(),
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { skinType: true, skinConcerns: true },
        })
      : Promise.resolve(null),
    prisma.orderItem.groupBy({
      by: ["productId"],
      _count: { _all: true },
    }),
  ]);

  const purchaseMap = new Map(
    purchaseCounts.map((g) => [g.productId, g._count._all]),
  );

  let seeds: { ids: string[]; products: ProductRow[] } = { ids: [], products: [] };
  let collab = new Map<string, number>();
  if (userId) {
    seeds = await loadSeeds(userId);
    collab = await collaborativeScores(seeds.ids);
  }

  const prof: Profile = { skinType: profile?.skinType, skinConcerns: profile?.skinConcerns };
  const ranked = candidates
    .map((p) => {
      const pop = popularityScore(p, purchaseMap);
      const content = userId ? contentScore(p, prof, seeds.products) : 0;
      const collabScore = collab.get(p.id) ?? 0;
      const score = W_POPULARITY * pop + W_CONTENT * content + W_COLLAB * collabScore;

      const reasons: string[] = [];
      if (content >= 3) reasons.push("Matches your skin profile");
      if (collabScore > 0) reasons.push("Others like you also bought this");
      if (reasons.length === 0) reasons.push("Popular right now");

      return { p, score, reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ p, score, reasons }) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      price: p.price,
      discountPrice: p.discountPrice,
      image: p.images[0]?.url ?? null,
      category: p.category?.name ?? null,
      avgRating: avgRating(p.reviews),
      reviewCount: p.reviews.length,
      score: Math.round(score * 100) / 100,
      reasons,
    }));

  return ranked;
}

// ─── Shop-page ranking (keyword match, no ML) ───────────────────────────────
// Products whose skin type / concerns / ingredients overlap the user's
// onboarding keywords float to the top; ties keep a random order so the
// catalog still rotates. With no onboarding data the whole catalog is shuffled.

type RankableProduct = {
  id: string;
  title: string;
  skinType: string | null;
  skinConcerns: string | null;
  ingredients: string | null;
};

export type SkinProfile = {
  skinType?: string | null;
  skinConcerns?: string | null;
} | null;

function tokenizeProfile(value?: string | null): string[] {
  return (value ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function rankProductIds(
  products: RankableProduct[],
  profile: SkinProfile,
): string[] {
  const keywords = [
    ...new Set([
      ...tokenizeProfile(profile?.skinType),
      ...tokenizeProfile(profile?.skinConcerns),
    ]),
  ];

  // Stable sort on a shuffled list: unmatched ties stay randomly ordered.
  const ids = shuffled(products.map((product) => product.id));
  if (keywords.length === 0) return ids;

  const scores = new Map<string, number>();
  for (const product of products) {
    const haystack = new Set(
      tokenizeProfile(
        `${product.title} ${product.skinType ?? ""} ${product.skinConcerns ?? ""} ${product.ingredients ?? ""}`,
      ),
    );
    scores.set(
      product.id,
      keywords.filter((keyword) => haystack.has(keyword)).length,
    );
  }

  return ids.sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0));
}
