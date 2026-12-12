import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

// Only raster images are served. SVG is deliberately absent because it can
// execute script and would enable stored XSS when opened in a browser.
const SAFE_CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    // Security check: prevent directory traversal attacks
    const sanitizedFilename = path.basename(filename);
    const ext = path.extname(sanitizedFilename).toLowerCase();
    const contentType = SAFE_CONTENT_TYPES[ext];

    if (!contentType) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const uploadsDir = path.resolve(process.cwd(), "uploads");
    const filePath = path.resolve(uploadsDir, sanitizedFilename);

    // Defense in depth: the resolved path must stay inside the uploads dir.
    if (filePath !== path.join(uploadsDir, sanitizedFilename) || !filePath.startsWith(uploadsDir + path.sep)) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    // Verify file exists
    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const fileBuffer = await fs.readFile(filePath);

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        // Stop MIME sniffing so contents can never be treated as HTML/JS.
        "X-Content-Type-Options": "nosniff",
        // Neutralise any active content if a non-image slips through.
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": `inline; filename="${sanitizedFilename.replace(/["\\\r\n]/g, "")}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Error serving image:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
