import { randomBytes } from "crypto";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_UPLOAD_FILES = 5;
export const MAX_IMAGE_DIMENSION = 6000;
export const MAX_IMAGE_PIXELS = 25_000_000;
export const MAX_IMAGE_OUTPUT_DIMENSION = 2400;

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (configured) {
    // Runtime-configured mount; exclude from Turbopack output tracing.
    return path.resolve(/* turbopackIgnore: true */ configured);
  }
  return path.join(process.cwd(), "uploads");
}

function detectRasterFormat(buffer: Buffer): "jpeg" | "png" | "webp" | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

/**
 * Validate an untrusted image and re-encode it to a stripped WebP.
 * SVG, GIF, AVIF and any polyglot/unknown formats are rejected.
 */
export async function storeImage(buffer: Buffer): Promise<string> {
  if (!buffer.length) throw new UploadValidationError("The uploaded file is empty.");
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new UploadValidationError("Each image must be 8 MB or smaller.");
  }

  const detected = detectRasterFormat(buffer);
  if (!detected) {
    throw new UploadValidationError("Only JPEG, PNG and WebP images are supported.");
  }

  let output: Buffer;
  try {
    const image = sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    });
    const metadata = await image.metadata();

    if (metadata.format !== detected) {
      throw new UploadValidationError("The file contents do not match a supported image format.");
    }
    if (!metadata.width || !metadata.height) {
      throw new UploadValidationError("The image has invalid dimensions.");
    }
    if (
      metadata.width > MAX_IMAGE_DIMENSION ||
      metadata.height > MAX_IMAGE_DIMENSION
    ) {
      throw new UploadValidationError("Images must be 6000×6000 pixels or smaller.");
    }

    output = await image
      .rotate()
      .resize({
        width: MAX_IMAGE_OUTPUT_DIMENSION,
        height: MAX_IMAGE_OUTPUT_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
  } catch (error) {
    if (error instanceof UploadValidationError) throw error;
    throw new UploadValidationError("The uploaded image could not be processed.");
  }

  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  const filename = `${randomBytes(16).toString("hex")}.webp`;
  await fs.writeFile(path.join(dir, filename), output, { mode: 0o640 });
  return `/uploads/${filename}`;
}

export function resolveUploadPath(filename: string): { filePath: string; contentType: string } | null {
  const safe = path.basename(filename);
  if (safe !== filename) return null;

  const extension = path.extname(safe).toLowerCase();
  const contentTypes: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  const contentType = contentTypes[extension];
  if (!contentType) return null;

  const dir = getUploadDir();
  const filePath = path.resolve(dir, safe);
  if (!filePath.startsWith(`${dir}${path.sep}`)) return null;

  return { filePath, contentType };
}
