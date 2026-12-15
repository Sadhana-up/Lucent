import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { processOutboxSafely } from "@/lib/outbox";
import { parsePagination } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const pagination = parsePagination(searchParams, { defaultLimit: 20, maxLimit: 50 });
  if (!pagination) {
    return NextResponse.json({ error: "Invalid pagination parameters." }, { status: 400 });
  }
  const { page, limit, skip } = pagination;
  const unreadOnly = searchParams.get("unread") === "true";

  // Opportunistically deliver queued events so in-app notifications appear
  // without a separate worker. Safe to run from multiple processes.
  void processOutboxSafely();

  const where = {
    userId: session.user.id,
    ...(unreadOnly ? { readAt: null } : {}),
  };

  const [notifications, total, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        orderId: true,
        data: true,
        readAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: session.user.id, readAt: null } }),
  ]);

  return NextResponse.json({ notifications, total, unread, page, limit });
}

export async function PATCH(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const read = body?.read !== false;

  const result = await prisma.notification.updateMany({
    where: { userId: session.user.id, readAt: read ? null : { not: null } },
    data: { readAt: read ? new Date() : null },
  });

  return NextResponse.json({ ok: true, updated: result.count });
}
