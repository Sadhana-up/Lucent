import "dotenv/config";
import fs from "fs";
import path from "path";

const EDITORIAL_DIR = path.join(process.cwd(), "public", "images", "editorial");
const PEXELS_API_KEY = process.env.PEXELS_API_KEY;
const PEXELS_SEARCH_URL = "https://api.pexels.com/v1/search";

if (!PEXELS_API_KEY) {
  throw new Error("Missing PEXELS_API_KEY in .env");
}

interface AssetSpec {
  filename: string;
  query: string;
  orientation?: "portrait" | "landscape" | "square";
  index?: number;
  size?: "large2x" | "large" | "medium";
}

const SINGLE_ASSETS: AssetSpec[] = [
  {
    filename: "split-main.jpg",
    query: "botanical skincare dropper bottle moody shadow",
    orientation: "portrait",
    index: 0,
    size: "large2x",
  },
  {
    filename: "split-thumb.jpg",
    query: "facial oil serum droplet glass skin closeup",
    orientation: "square",
    index: 1,
    size: "large",
  },
  {
    filename: "diff-1.jpg",
    query: "skincare ingredients amber glass dropper dark",
    orientation: "portrait",
    index: 2,
    size: "large2x",
  },
  {
    filename: "diff-2.jpg",
    query: "herbal apothecary glass jars botanical leaves",
    orientation: "portrait",
    index: 0,
    size: "large2x",
  },
  {
    filename: "diff-3.jpg",
    query: "skincare serum pipette drop macro",
    orientation: "portrait",
    index: 3,
    size: "large2x",
  },
  {
    filename: "diff-4.jpg",
    query: "amber glass dropper skincare dark shadow aesthetic",
    orientation: "portrait",
    index: 1,
    size: "large2x",
  },
  {
    filename: "charter-portrait.jpg",
    query: "skincare serum woman face natural beauty soft sunlight",
    orientation: "portrait",
    index: 1,
    size: "large2x",
  },
  {
    filename: "essential-fallback-1.jpg",
    query: "minimalist facial cleanser bottle cream aesthetic",
    orientation: "portrait",
    index: 0,
    size: "large",
  },
  {
    filename: "essential-fallback-2.jpg",
    query: "luxury face cream jar stone neutral",
    orientation: "portrait",
    index: 1,
    size: "large",
  },
  {
    filename: "essential-fallback-3.jpg",
    query: "botanical facial mist toner bottle",
    orientation: "portrait",
    index: 2,
    size: "large",
  },
  {
    filename: "essential-fallback-4.jpg",
    query: "sunscreen skincare tube minimal aesthetic",
    orientation: "portrait",
    index: 0,
    size: "large",
  },
];

const TESTIMONIAL_QUERIES = [
  "natural glowing skin portrait woman soft light",
  "south asian woman natural portrait neutral background",
  "man skincare clean face portrait natural light",
  "young woman minimal beauty portrait daylight",
  "asian woman calm portrait natural skin",
  "woman smiling natural makeup free portrait",
];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPexelsPhotoUrl(
  query: string,
  orientation: "portrait" | "landscape" | "square" = "portrait",
  pickIndex = 0,
  size: "large2x" | "large" | "medium" = "large"
): Promise<string> {
  const url = `${PEXELS_SEARCH_URL}?query=${encodeURIComponent(query)}&orientation=${orientation}&per_page=8`;
  const res = await fetch(url, {
    headers: { Authorization: PEXELS_API_KEY! },
  });

  if (!res.ok) {
    throw new Error(`Pexels API error (${res.status}) for "${query}": ${await res.text()}`);
  }

  const data = (await res.json()) as {
    photos?: Array<{ src: Record<string, string> }>;
  };
  const photos = data.photos ?? [];
  if (photos.length === 0) {
    throw new Error(`No Pexels photos found for "${query}"`);
  }

  const chosen = photos[pickIndex % photos.length];
  return chosen.src[size] || chosen.src.large || chosen.src.original;
}

async function downloadToFile(url: string, destPath: string) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buffer);
}

async function main() {
  fs.mkdirSync(EDITORIAL_DIR, { recursive: true });

  for (const spec of SINGLE_ASSETS) {
    const dest = path.join(EDITORIAL_DIR, spec.filename);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) {
      console.log(`✓ ${spec.filename} already exists, skipping`);
      continue;
    }
    const url = await fetchPexelsPhotoUrl(
      spec.query,
      spec.orientation,
      spec.index ?? 0,
      spec.size ?? "large"
    );
    await downloadToFile(url, dest);
    console.log(`✓ Downloaded ${spec.filename}`);
    await sleep(250);
  }

  for (let i = 0; i < TESTIMONIAL_QUERIES.length; i++) {
    const filename = `testimonial-${i + 1}.jpg`;
    const dest = path.join(EDITORIAL_DIR, filename);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) {
      console.log(`✓ ${filename} already exists, skipping`);
      continue;
    }
    const url = await fetchPexelsPhotoUrl(TESTIMONIAL_QUERIES[i], "portrait", 0, "large");
    await downloadToFile(url, dest);
    console.log(`✓ Downloaded ${filename}`);
    await sleep(250);
  }

  console.log("✅ Editorial photography prepared in public/images/editorial/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
