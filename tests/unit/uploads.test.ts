import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  MAX_UPLOAD_BYTES,
  UploadValidationError,
  resolveUploadPath,
  storeImage,
} from "../../src/lib/uploads";

let tempDir = "";

test.before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "lucent-upload-test-"));
  process.env.UPLOAD_DIR = tempDir;
});

test.after(async () => {
  delete process.env.UPLOAD_DIR;
  await fs.rm(tempDir, { recursive: true, force: true });
});

async function raster(format: "jpeg" | "png") {
  return sharp({
    create: { width: 32, height: 24, channels: 3, background: { r: 20, g: 90, b: 50 } },
  })
    .toFormat(format)
    .toBuffer();
}

test("stores a valid JPEG as a stripped WebP", async () => {
  const url = await storeImage(await raster("jpeg"));
  assert.match(url, /^\/uploads\/[a-f0-9]{32}\.webp$/);
  const filename = url.split("/").pop()!;
  const stored = await fs.readFile(path.join(tempDir, filename));
  const metadata = await sharp(stored).metadata();
  assert.equal(metadata.format, "webp");
});

test("stores a valid PNG", async () => {
  const url = await storeImage(await raster("png"));
  assert.match(url, /^\/uploads\/[a-f0-9]{32}\.webp$/);
});

test("rejects SVG regardless of client MIME", async () => {
  await assert.rejects(
    () =>
      storeImage(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        ),
      ),
    UploadValidationError,
  );
});

test("rejects spoofed / non-image content", async () => {
  await assert.rejects(() => storeImage(Buffer.from("GIF89a not an image")), UploadValidationError);
  await assert.rejects(
    () => storeImage(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01, 0x02])),
    UploadValidationError,
  );
});

test("rejects oversized payloads", async () => {
  await assert.rejects(
    () => storeImage(Buffer.alloc(MAX_UPLOAD_BYTES + 1)),
    UploadValidationError,
  );
});

test("upload path resolution blocks traversal and active formats", () => {
  assert.equal(resolveUploadPath("../../etc/passwd"), null);
  assert.equal(resolveUploadPath("evil.svg"), null);
  assert.equal(resolveUploadPath("evil.html"), null);
  assert.ok(resolveUploadPath("0123456789abcdef0123456789abcdef.webp"));
});
