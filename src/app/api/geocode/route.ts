import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isWithinNepal } from "@/lib/geo";
import { reverseGeocode, searchNepal } from "@/lib/nominatim";
import { rateLimitDb } from "@/lib/rate-limit-db";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = await rateLimitDb(`geocode:${session.user.id}`, {
      windowMs: 60_000,
      max: 40,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many searches. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
      );
    }

    const { searchParams } = new URL(request.url);
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");

    if (lat !== null || lon !== null) {
      const latitude = Number(lat);
      const longitude = Number(lon);

      if (!isWithinNepal(latitude, longitude)) {
        return NextResponse.json(
          { error: "Please choose a location inside Nepal." },
          { status: 400 },
        );
      }

      const result = await reverseGeocode(latitude, longitude);
      if (!result) {
        return NextResponse.json(
          { error: "Could not find an address for this location." },
          { status: 404 },
        );
      }

      return NextResponse.json({ result });
    }

    const query = searchParams.get("q")?.trim().slice(0, 200) ?? "";
    if (query.length < 2) {
      return NextResponse.json(
        { error: "Enter at least 2 characters to search." },
        { status: 400 },
      );
    }

    const results = await searchNepal(query);
    return NextResponse.json({ results });
  } catch (error) {
    console.error("Error geocoding:", error);
    return NextResponse.json(
      { error: "Location search is temporarily unavailable. Please try again." },
      { status: 502 },
    );
  }
}
