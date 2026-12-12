import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimitDb } from "@/lib/rate-limit-db";
import {
  MAX_UPLOAD_FILES,
  UploadValidationError,
  storeImage,
} from "@/lib/uploads";

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limited = await rateLimitDb(`uploads:${session.user.id}`, {
      windowMs: 60_000,
      max: 30,
    });
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, Math.ceil(limited.retryAfterMs / 1000))),
          },
        },
      );
    }

    const formData = await request.formData();
    const files = formData.getAll("file").filter((value): value is File => value instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    if (files.length > MAX_UPLOAD_FILES) {
      return NextResponse.json(
        { error: `A maximum of ${MAX_UPLOAD_FILES} images can be uploaded at once.` },
        { status: 400 },
      );
    }

    const urls: string[] = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      urls.push(await storeImage(buffer));
    }

    // `url` is kept for the mobile client's single-image callers.
    return NextResponse.json({ urls, url: urls[0] });
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
  }
}
