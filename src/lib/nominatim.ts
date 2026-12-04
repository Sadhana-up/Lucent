import {
  NEPAL_BOUNDS,
  type GeocodeAddress,
  type GeocodeResult,
} from "@/lib/geo";

const NOMINATIM_BASE =
  process.env.NOMINATIM_BASE_URL?.trim().replace(/\/$/, "") ||
  "https://nominatim.openstreetmap.org";
const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT?.trim() ||
  "Lucent/1.0 (Nepal delivery location picker)";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 1100;

const cache = new Map<string, { expiresAt: number; value: unknown }>();
let lastRequestAt = 0;

function readCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeCache(key: string, value: unknown) {
  if (cache.size > 1000) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

async function nominatimFetch<T>(path: string): Promise<T> {
  const wait = lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now();
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastRequestAt = Date.now();

  const response = await fetch(`${NOMINATIM_BASE}${path}`, {
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "en,ne;q=0.8",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    throw new Error(`Nominatim request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

interface NominatimRawResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  category?: string;
  type?: string;
  address?: Record<string, string>;
}

function mapAddress(raw: Record<string, string> | undefined): GeocodeAddress {
  if (!raw) return {};
  return {
    houseNumber: raw.house_number,
    road: raw.road,
    neighbourhood: raw.neighbourhood,
    suburb: raw.suburb,
    city: raw.city,
    town: raw.town,
    village: raw.village,
    municipality: raw.municipality,
    county: raw.county,
    state: raw.state,
    postcode: raw.postcode,
    country: raw.country,
  };
}

function mapResult(raw: NominatimRawResult): GeocodeResult | null {
  const latitude = Number(raw.lat);
  const longitude = Number(raw.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    id: String(raw.place_id),
    displayName: raw.display_name,
    name: raw.name ?? raw.display_name.split(",")[0]?.trim() ?? "",
    latitude,
    longitude,
    address: mapAddress(raw.address),
    category: raw.category,
    type: raw.type,
  };
}

const NEPAL_VIEWBOX = [
  NEPAL_BOUNDS.minLng,
  NEPAL_BOUNDS.maxLat,
  NEPAL_BOUNDS.maxLng,
  NEPAL_BOUNDS.minLat,
].join(",");

export async function searchNepal(
  query: string,
  limit = 8,
): Promise<GeocodeResult[]> {
  const normalized = query.trim().replace(/\s+/g, " ");
  if (normalized.length < 2) return [];

  const cacheKey = `search:${normalized.toLowerCase()}:${limit}`;
  const cached = readCache<GeocodeResult[]>(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    q: normalized,
    format: "jsonv2",
    addressdetails: "1",
    limit: String(limit),
    countrycodes: "np",
    viewbox: NEPAL_VIEWBOX,
    bounded: "0",
    dedupe: "1",
    "accept-language": "en,ne",
  });

  const raw = await nominatimFetch<NominatimRawResult[]>(
    `/search?${params.toString()}`,
  );

  const seen = new Set<string>();
  const results = raw
    .map(mapResult)
    .filter((result): result is GeocodeResult => {
      if (result === null) return false;
      const key = result.displayName.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  writeCache(cacheKey, results);
  return results;
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<GeocodeResult | null> {
  const cacheKey = `reverse:${latitude.toFixed(5)}:${longitude.toFixed(5)}`;
  const cached = readCache<GeocodeResult | null>(cacheKey);
  if (cached !== null) return cached;

  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
    "accept-language": "en,ne",
  });

  const raw = await nominatimFetch<NominatimRawResult & { error?: string }>(
    `/reverse?${params.toString()}`,
  );

  const result = raw && !raw.error ? mapResult(raw) : null;
  writeCache(cacheKey, result);
  return result;
}
