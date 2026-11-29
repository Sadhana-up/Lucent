import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getRecommendations } from "@/lib/recommendations";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "12")));

    const session = await auth.api.getSession({ headers: request.headers });
    const userId = session?.user?.id ?? null;

    const recommendations = await getRecommendations(userId, limit);

    return NextResponse.json({ recommendations, personalized: Boolean(userId) });
  } catch (error) {
    console.error("Error loading recommendations:", error);
    return NextResponse.json({ error: "Failed to load recommendations" }, { status: 500 });
  }
}
