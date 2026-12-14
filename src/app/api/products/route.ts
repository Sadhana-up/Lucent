import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { parsePagination } from "@/lib/utils";
import { lazySweepExpiredReservations } from "@/lib/inventory";
import { trackActivity } from "@/lib/activity";
import { rankProductIds } from "@/lib/recommendations";
import { PUBLIC_PRODUCT_WHERE } from "@/lib/visibility";
import { getConcernSearchTerms } from "@/lib/taxonomy";
import {
  ProductValidationError,
  validateProductWrite,
} from "@/lib/product-validation";

export async function GET(request: NextRequest) {
  try {
    // Reservation expiry has no scheduler; throttle a sweep on public catalog traffic.
    void lazySweepExpiredReservations();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    if (search) {
      const session = await auth.api.getSession({ headers: request.headers });
      if (session?.user) {
        const category = searchParams.get("category");
        trackActivity({
          userId: session.user.id,
          type: "SEARCH",
          query: search,
          metadata: category ? { category } : undefined,
        });
      }
    }
    const categorySlug = searchParams.get("category") || "";
    const skinType = searchParams.get("skinType") || "";
    const concern = searchParams.get("concern") || "";
    const sellerSlug = searchParams.get("seller") || "";
    const inStock = searchParams.get("inStock") === "true";
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const sort = searchParams.get("sort") || "featured";
    const pagination = parsePagination(searchParams, { defaultLimit: 24, maxLimit: 100 });
    if (!pagination) {
      return NextResponse.json({ error: "Invalid pagination parameters." }, { status: 400 });
    }
    const { page, limit, skip } = pagination;

    const andFilters: Record<string, unknown>[] = [];
    const where: Record<string, unknown> = {
      ...PUBLIC_PRODUCT_WHERE,
    };

    if (search) {
      andFilters.push({
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          { skinConcerns: { contains: search, mode: "insensitive" } },
          { ingredients: { contains: search, mode: "insensitive" } },
          { seller: { storeName: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    if (sellerSlug) {
      where.seller = { isVerified: true, storeSlug: sellerSlug };
    }

    if (skinType) {
      andFilters.push({
        OR: [
          { skinType: { contains: skinType, mode: "insensitive" } },
          { skinType: { equals: "all", mode: "insensitive" } },
        ],
      });
    }

    if (concern) {
      const terms = getConcernSearchTerms(concern);
      andFilters.push({
        OR: terms.map((term) => ({
          skinConcerns: { contains: term, mode: "insensitive" },
        })),
      });
    }

    if (inStock) {
      where.stock = { gt: 0 };
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    if (minPrice || maxPrice) {
      const priceFilter: Record<string, number> = {};
      if (minPrice) {
        const value = Number(minPrice);
        if (!Number.isFinite(value) || value < 0) {
          return NextResponse.json({ error: "Invalid minimum price." }, { status: 400 });
        }
        priceFilter.gte = value;
      }
      if (maxPrice) {
        const value = Number(maxPrice);
        if (!Number.isFinite(value) || value < 0) {
          return NextResponse.json({ error: "Invalid maximum price." }, { status: 400 });
        }
        priceFilter.lte = value;
      }
      where.price = priceFilter;
    }

    const orderBy: Record<string, string>[] = (() => {
      switch (sort) {
        case "price_asc": return [{ price: "asc" }];
        case "price_desc": return [{ price: "desc" }];
        case "oldest": return [{ createdAt: "asc" }];
        default: return [{ createdAt: "desc" }];
      }
    })();

    const include = {
      images: { orderBy: { sortOrder: "asc" as const } },
      category: { select: { id: true, name: true, slug: true } },
      seller: {
        select: {
          storeName: true,
          storeSlug: true,
          logo: true,
          isVerified: true,
        },
      },
      reviews: { select: { rating: true } },
    };

    const isDefaultFeatured =
      !search &&
      !categorySlug &&
      !skinType &&
      !concern &&
      !sellerSlug &&
      !inStock &&
      !minPrice &&
      !maxPrice &&
      (sort === "featured" || sort === "newest");

    let rankedIds: string[] | null = null;
    if (isDefaultFeatured && sort === "featured") {
      const [rows, session] = await Promise.all([
        prisma.product.findMany({
          where,
          select: { id: true, title: true, skinType: true, skinConcerns: true, ingredients: true },
        }),
        auth.api.getSession({ headers: request.headers }),
      ]);
      const profile = session?.user
        ? await prisma.user.findUnique({
            where: { id: session.user.id },
            select: { skinType: true, skinConcerns: true },
          })
        : null;
      rankedIds = rankProductIds(rows, profile);
    }

    const pageIds = rankedIds ? rankedIds.slice(skip, skip + limit) : null;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: pageIds ? { ...where, id: { in: pageIds } } : where,
        include,
        ...(pageIds ? {} : { orderBy, skip, take: limit }),
      }),
      prisma.product.count({ where }),
    ]);

    if (pageIds) {
      const position = new Map(pageIds.map((id, index) => [id, index]));
      products.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
    }

    const formatted = products.map((p) => {
      const totalRating = p.reviews.reduce((acc, r) => acc + r.rating, 0);
      const avgRating = p.reviews.length > 0 ? parseFloat((totalRating / p.reviews.length).toFixed(1)) : null;
      return {
        ...p,
        price: Number(p.price),
        discountPrice: p.discountPrice !== null ? Number(p.discountPrice) : null,
        avgRating,
        reviewCount: p.reviews.length,
      };
    });

    if (sort === "rating") {
      formatted.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
    }

    return NextResponse.json({ products: formatted, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Error fetching products:", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as { role?: string }).role;

    const sellerProfile = await prisma.sellerProfile.findUnique({
      where: { userId: session.user.id },
    });

    if (!sellerProfile && userRole !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: You must register as a seller before adding products." },
        { status: 403 }
      );
    }

    if (sellerProfile && !sellerProfile.isVerified && userRole !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Your seller account is pending admin verification." },
        { status: 403 }
      );
    }

    let targetSellerId = sellerProfile?.id;
    if (!targetSellerId && userRole === "admin") {
      const firstVerified = await prisma.sellerProfile.findFirst({ where: { isVerified: true } });
      if (!firstVerified) {
        return NextResponse.json({ error: "No verified seller profile available" }, { status: 400 });
      }
      targetSellerId = firstVerified.id;
    }
    if (!targetSellerId) {
      return NextResponse.json({ error: "Seller profile is required." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const values = validateProductWrite(body);

    if (body && typeof body === "object" && "sellerId" in body) {
      return NextResponse.json({ error: "Seller ownership cannot be set by the client." }, { status: 400 });
    }

    if (values.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: values.categoryId },
        select: { id: true, isActive: true },
      });
      if (!category || !category.isActive) {
        return NextResponse.json({ error: "Invalid category." }, { status: 400 });
      }
    }

    let resolvedStatus: string = values.status;
    if (values.stock === 0) {
      resolvedStatus = "OUT_OF_STOCK";
    }
    if (resolvedStatus === "ACTIVE" && userRole !== "admin" && !sellerProfile?.isVerified) {
      return NextResponse.json({ error: "Only verified sellers can publish active products" }, { status: 403 });
    }

    // Generate unique slug
    const baseSlug =
      values.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "") ||
      "product";
    let slug = baseSlug;
    let count = 1;
    while (await prisma.product.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${count++}`;
    }

    const product = await prisma.product.create({
      data: {
        sellerId: targetSellerId,
        categoryId: values.categoryId,
        title: values.title,
        slug,
        description: values.description,
        price: values.price,
        discountPrice: values.discountPrice,
        stock: values.stock,
        skinType: values.skinType,
        skinConcerns: values.skinConcerns,
        ingredients: values.ingredients,
        usageInstructions: values.usageInstructions,
        status: resolvedStatus,
        publishedAt: resolvedStatus === "ACTIVE" ? new Date() : null,
        images: {
          create: (values.images ?? []).map((url, index) => ({
            url,
            isPrimary: index === 0,
            sortOrder: index,
          })),
        },
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        category: true,
      },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    if (error instanceof ProductValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Error creating product:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
