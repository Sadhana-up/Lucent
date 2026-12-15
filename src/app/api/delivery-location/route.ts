import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { isWithinNepal } from "@/lib/geo";

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        latitude: true,
        longitude: true,
        deliveryAddress: true,
        deliveryCity: true,
        deliveryState: true,
        deliveryPostalCode: true,
      },
    });

    if (!user || user.latitude === null || user.longitude === null) {
      return NextResponse.json({ location: null });
    }

    return NextResponse.json({
      location: {
        latitude: user.latitude,
        longitude: user.longitude,
        address: user.deliveryAddress ?? "",
        city: user.deliveryCity ?? "",
        state: user.deliveryState ?? "",
        postalCode: user.deliveryPostalCode ?? "",
        displayName:
          [user.deliveryAddress, user.deliveryCity, user.deliveryState]
            .filter(Boolean)
            .join(", ") || "Saved delivery location",
      },
    });
  } catch (error) {
    console.error("Error fetching saved delivery location:", error);
    return NextResponse.json(
      { error: "Failed to fetch saved delivery location" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const latitude = Number(body?.latitude);
    const longitude = Number(body?.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !isWithinNepal(latitude, longitude)) {
      return NextResponse.json(
        { error: "Please choose a delivery location inside Nepal." },
        { status: 400 },
      );
    }

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        latitude,
        longitude,
        deliveryAddress: text(body?.address, 1000) || null,
        deliveryCity: text(body?.city, 100) || null,
        deliveryState: text(body?.state, 100) || null,
        deliveryPostalCode: text(body?.postalCode, 20) || null,
      },
      select: {
        latitude: true,
        longitude: true,
        deliveryAddress: true,
        deliveryCity: true,
        deliveryState: true,
        deliveryPostalCode: true,
      },
    });

    return NextResponse.json({ location: user });
  } catch (error) {
    console.error("Error saving delivery location:", error);
    return NextResponse.json(
      { error: "Failed to save delivery location" },
      { status: 500 },
    );
  }
}
