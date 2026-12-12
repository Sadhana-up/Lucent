export const MAX_CHAT_IMAGES = 3;
export const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

function magicMatches(buffer: Buffer, mime: string): boolean {
  if (mime === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  if (mime === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export class ChatImageError extends Error {}

/**
 * Validate base64 chat attachments before forwarding them to the AI service.
 * Rejects unsupported formats, spoofed MIME types, oversized payloads and
 * non-image data. Returns the decoded byte length for logging without content.
 */
export function validateChatImages(
  images: { mime_type?: unknown; data?: unknown }[] | null | undefined,
): { mime_type: string; data: string }[] {
  if (!images?.length) return [];
  if (images.length > MAX_CHAT_IMAGES) {
    throw new ChatImageError(`A maximum of ${MAX_CHAT_IMAGES} images is allowed.`);
  }

  return images.map((image) => {
    const mime = typeof image.mime_type === "string" ? image.mime_type.toLowerCase() : "";
    if (!ALLOWED.has(mime)) {
      throw new ChatImageError("Only JPEG, PNG and WebP images are supported.");
    }
    if (typeof image.data !== "string" || image.data.length === 0) {
      throw new ChatImageError("An attached image is empty.");
    }
    if (image.data.length > Math.ceil(MAX_CHAT_IMAGE_BYTES * 1.4)) {
      throw new ChatImageError("Each image must be 5 MB or smaller.");
    }

    let buffer: Buffer;
    try {
      buffer = Buffer.from(image.data, "base64");
    } catch {
      throw new ChatImageError("An attached image is not valid base64.");
    }

    if (buffer.length === 0 || buffer.length > MAX_CHAT_IMAGE_BYTES) {
      throw new ChatImageError("Each image must be 5 MB or smaller.");
    }
    if (!magicMatches(buffer, mime)) {
      throw new ChatImageError("An attached file is not a valid image.");
    }

    return { mime_type: mime, data: image.data };
  });
}
