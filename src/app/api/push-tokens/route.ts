import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const platform =
      typeof body?.platform === "string" ? body.platform.trim().slice(0, 20) || "unknown" : "unknown";

    if (!token || token.length < 10 || token.length > 500) {
      return NextResponse.json({ error: "A valid push token is required." }, { status: 400 });
    }

    await prisma.pushToken.upsert({
      where: { token },
      update: { userId: session.user.id, platform },
      create: { token, userId: session.user.id, platform },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error registering push token:", error);
    return NextResponse.json({ error: "Failed to register push token" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    const result = await prisma.pushToken.deleteMany({
      where: {
        userId: session.user.id,
        ...(token ? { token } : {}),
      },
    });

    return NextResponse.json({ ok: true, removed: result.count });
  } catch (error) {
    console.error("Error removing push token:", error);
    return NextResponse.json({ error: "Failed to remove push token" }, { status: 500 });
  }
}
