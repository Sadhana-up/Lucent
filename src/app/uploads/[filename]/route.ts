import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import { resolveUploadPath } from "@/lib/uploads";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ filename: string }> },
) {
  try {
    const { filename } = await params;
    const resolved = resolveUploadPath(filename);
    if (!resolved) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.readFile(resolved.filePath);
    } catch {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      headers: {
        "Content-Type": resolved.contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${filename}"`,
        // Uploaded media must never be able to execute in the app origin.
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-site",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Error serving image:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
