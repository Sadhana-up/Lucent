import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getRecommendations } from "@/lib/recommendations";
import { parseInteger } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const parsedLimit =
      rawLimit === null || rawLimit === ""
        ? 12
        : parseInteger(rawLimit, { min: 1, max: 50 });
    if (parsedLimit === null) {
      return NextResponse.json({ error: "Invalid limit parameter." }, { status: 400 });
    }
    const limit = parsedLimit;

    const session = await auth.api.getSession({ headers: request.headers });
    const userId = session?.user?.id ?? null;

    const recommendations = await getRecommendations(userId, limit);

    return NextResponse.json({ recommendations, personalized: Boolean(userId) });
  } catch (error) {
    console.error("Error loading recommendations:", error);
    return NextResponse.json({ error: "Failed to load recommendations" }, { status: 500 });
  }
}
