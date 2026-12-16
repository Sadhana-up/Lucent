import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { parsePagination } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const { searchParams } = new URL(request.url);
    const pagination = parsePagination(searchParams, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    if (!pagination) {
      return NextResponse.json(
        { error: "Invalid pagination parameters." },
        { status: 400 },
      );
    }
    const { page, limit, skip } = pagination;
    const search = searchParams.get("search")?.trim() || "";

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { comment: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
        { product: { title: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              seller: { select: { storeName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.review.count({ where }),
    ]);

    return NextResponse.json({
      reviews,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error("Error fetching admin reviews:", err);
    return NextResponse.json(
      { error: "Failed to fetch reviews." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const { session, error } = await requireAdmin(request.headers);
  if (error) return error;

  try {
    const { searchParams } = new URL(request.url);
    const reviewId = searchParams.get("id");
    if (!reviewId) {
      return NextResponse.json(
        { error: "Review id is required." },
        { status: 400 },
      );
    }

    const existing = await prisma.review.findUnique({
      where: { id: reviewId },
      select: {
        id: true,
        rating: true,
        product: { select: { title: true } },
        user: { select: { email: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }

    await prisma.review.delete({ where: { id: reviewId } });
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "delete_review",
        target: `review:${reviewId}`,
        metadata: {
          productTitle: existing.product?.title,
          reviewerEmail: existing.user?.email,
          rating: existing.rating,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error deleting admin review:", err);
    return NextResponse.json(
      { error: "Failed to delete review." },
      { status: 500 },
    );
  }
}
