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

export const POPULAR_LOCATIONS = [
  { name: "Kathmandu", latitude: 27.7172, longitude: 85.324 },
  { name: "Pokhara", latitude: 28.2096, longitude: 83.9856 },
  { name: "Lalitpur", latitude: 27.6667, longitude: 85.3167 },
  { name: "Bhaktapur", latitude: 27.671, longitude: 85.4298 },
  { name: "Bharatpur", latitude: 27.6833, longitude: 84.4333 },
  { name: "Butwal", latitude: 27.7, longitude: 83.45 },
  { name: "Biratnagar", latitude: 26.4525, longitude: 87.2718 },
  { name: "Birgunj", latitude: 27.0104, longitude: 84.877 },
  { name: "Dharan", latitude: 26.8123, longitude: 87.2837 },
  { name: "Nepalgunj", latitude: 28.05, longitude: 81.6167 },
] as const;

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
  category?: string;
  type?: string;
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

export function buildAddressLine(address: GeocodeAddress): string {
  return [
    [address.houseNumber, address.road].filter(Boolean).join(" "),
    address.neighbourhood ?? address.suburb,
  ]
    .filter(Boolean)
    .join(", ");
}

export function geocodeToDeliveryLocation(
  result: GeocodeResult,
): DeliveryLocation {
  const city =
    result.address.city ??
    result.address.town ??
    result.address.village ??
    result.address.municipality ??
    result.address.county ??
    "";

  return {
    latitude: result.latitude,
    longitude: result.longitude,
    address: buildAddressLine(result.address),
    city,
    state: result.address.state ?? "",
    postalCode: result.address.postcode ?? "",
    displayName: result.displayName,
  };
}

export interface DeliveryLocationValue {
  latitude: number | null;
  longitude: number | null;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  displayName?: string;
}

export interface DeliveryMapProps {
  value: DeliveryLocationValue | null;
  onChange: (location: DeliveryLocation) => void;
  disabled?: boolean;
}
