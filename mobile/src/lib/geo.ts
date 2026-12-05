// Coordinates + geocoding shapes shared with the web checkout (src/lib/geo.ts).

export const NEPAL_BOUNDS = {
  minLat: 26.0,
  maxLat: 30.8,
  minLng: 79.8,
  maxLng: 88.5,
} as const;

export const KATHMANDU_CENTER = {
  latitude: 27.7172,
  longitude: 85.324,
} as const;

export interface GeocodeAddress {
  houseNumber?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
}

export interface GeocodeResult {
  id: string;
  displayName: string;
  name: string;
  latitude: number;
  longitude: number;
  address: GeocodeAddress;
}

export interface DeliveryLocation {
  latitude: number;
  longitude: number;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  displayName: string;
}

export function isWithinNepal(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= NEPAL_BOUNDS.minLat &&
    latitude <= NEPAL_BOUNDS.maxLat &&
    longitude >= NEPAL_BOUNDS.minLng &&
    longitude <= NEPAL_BOUNDS.maxLng
  );
}

export function geocodeToDeliveryLocation(result: GeocodeResult): DeliveryLocation {
  const city =
    result.address.city ??
    result.address.town ??
    result.address.village ??
    result.address.municipality ??
    result.address.county ??
    '';

  return {
    latitude: result.latitude,
    longitude: result.longitude,
    address: [[result.address.houseNumber, result.address.road].filter(Boolean).join(' '), result.address.neighbourhood ?? result.address.suburb]
      .filter(Boolean)
      .join(', '),
    city,
    state: result.address.state ?? '',
    postalCode: result.address.postcode ?? '',
    displayName: result.displayName,
  };
}

export function mapLink(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}
