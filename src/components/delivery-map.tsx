"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  Crosshair,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Search,
} from "lucide-react";
import {
  KATHMANDU_CENTER,
  POPULAR_LOCATIONS,
  geocodeToDeliveryLocation,
  isWithinNepal,
  type DeliveryMapProps,
  type GeocodeResult,
} from "@/lib/geo";

function MapClickHandler({
  onPick,
}: {
  onPick: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function MapView({
  latitude,
  longitude,
}: {
  latitude: number | null;
  longitude: number | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 15), {
        duration: 0.8,
      });
    }
  }, [latitude, longitude, map]);

  return null;
}

function distanceMeters(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): number {
  const radius = 6_371_000;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const deltaLat = toRadians(toLat - fromLat);
  const deltaLng = toRadians(toLng - fromLng);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(fromLat)) *
      Math.cos(toRadians(toLat)) *
      Math.sin(deltaLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(a));
}

function MapResize({ expanded }: { expanded: boolean }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(timer);
  }, [expanded, map]);

  return null;
}

export default function DeliveryMap({
  value,
  onChange,
  disabled = false,
}: DeliveryMapProps) {
  const [query, setQuery] = useState(value?.displayName ?? "");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tracking, setTracking] = useState(false);
  const valueRef = useRef(value);
  const watchIdRef = useRef<number | null>(null);
  const lastLiveRef = useRef<{
    lat: number;
    lng: number;
    at: number;
    resolvedAt: number;
  } | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (valueRef.current?.latitude != null && valueRef.current?.longitude != null) {
        return;
      }
      if (!("geolocation" in navigator)) return;
      if (typeof window !== "undefined" && !window.isSecureContext) return;

      const locate = () => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (valueRef.current?.latitude != null) return;
            const { latitude: lat, longitude: lng } = position.coords;
            if (isWithinNepal(lat, lng)) void resolveCoordinates(lat, lng);
          },
          () => {},
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
      };

      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: "geolocation" })
          .then((status) => {
            if (status.state !== "denied") locate();
          })
          .catch(() => locate());
      } else {
        locate();
      }
    }, 1500);

    return () => clearTimeout(timer);
    // Auto-locate once when the picker opens without a saved location.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latitude = value?.latitude ?? null;
  const longitude = value?.longitude ?? null;
  const point =
    latitude !== null && longitude !== null
      ? { latitude, longitude }
      : null;

  const markerIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#2D5A3D;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      }),
    [],
  );

  async function resolveCoordinates(lat: number, lng: number) {
    if (!isWithinNepal(lat, lng)) {
      setError("Please choose a location inside Nepal.");
      return;
    }

    setResolving(true);
    setError("");
    try {
      const response = await fetch(`/api/geocode?lat=${lat}&lon=${lng}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not resolve this location.");
      }

      const location = geocodeToDeliveryLocation(data.result as GeocodeResult);
      onChange(location);
      setQuery(location.displayName);
      setResults([]);
      setHasSearched(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not resolve this location.",
      );
    } finally {
      setResolving(false);
    }
  }

  function selectResult(result: GeocodeResult) {
    stopTracking();
    const location = geocodeToDeliveryLocation(result);
    onChange(location);
    setQuery(result.displayName);
    setResults([]);
    setHasSearched(false);
  }

  async function handleSearch() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError("Enter at least 2 characters to search.");
      return;
    }

    setSearching(true);
    setError("");
    setHasSearched(true);

    try {
      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(trimmed)}`,
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Search failed. Please try again.");
      }

      const nextResults: GeocodeResult[] = data.results ?? [];
      setResults(nextResults);
      if (nextResults.length === 0) {
        setError("No places found in Nepal. Try a landmark, street, or city.");
      }
    } catch (err) {
      setResults([]);
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function selectPopularCity(city: (typeof POPULAR_LOCATIONS)[number]) {
    stopTracking();
    setSearching(true);
    setError("");
    setHasSearched(true);

    try {
      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(`${city.name}, Nepal`)}`,
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not find this city.");
      }

      const first = (data.results as GeocodeResult[] | undefined)?.[0];
      if (first) {
        selectResult(first);
      } else {
        await resolveCoordinates(city.latitude, city.longitude);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not find this city.",
      );
    } finally {
      setSearching(false);
    }
  }

  function stopTracking() {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastLiveRef.current = null;
    setTracking(false);
  }

  function applyLivePosition(position: GeolocationPosition) {
    const { latitude: lat, longitude: lng } = position.coords;

    if (!isWithinNepal(lat, lng)) {
      setError("Your current location is outside Nepal.");
      stopTracking();
      return;
    }

    const now = Date.now();
    const last = lastLiveRef.current;

    if (!last) {
      lastLiveRef.current = { lat, lng, at: now, resolvedAt: now };
      void resolveCoordinates(lat, lng);
      return;
    }

    const moved = distanceMeters(last.lat, last.lng, lat, lng);
    if (now - last.resolvedAt > 30_000 || moved > 100) {
      lastLiveRef.current = { lat, lng, at: now, resolvedAt: now };
      void resolveCoordinates(lat, lng);
      return;
    }

    if (moved > 10 && now - last.at > 4_000) {
      lastLiveRef.current = { lat, lng, at: now, resolvedAt: last.resolvedAt };
      const current = valueRef.current;
      onChange({
        latitude: lat,
        longitude: lng,
        address: current?.address ?? "",
        city: current?.city ?? "",
        state: current?.state ?? "",
        postalCode: current?.postalCode ?? "",
        displayName: "Live location",
      });
    }
  }

  function toggleTracking() {
    if (tracking) {
      stopTracking();
      return;
    }

    if (!("geolocation" in navigator)) {
      setError("Your browser does not support geolocation.");
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError(
        "Live location needs HTTPS or localhost. Open the app on http://localhost:3000 or use HTTPS.",
      );
      return;
    }

    setError("");
    lastLiveRef.current = null;
    setTracking(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      applyLivePosition,
      (geoError) => {
        setTracking(false);
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        setError(
          geoError.code === 1
            ? "Location permission denied. Allow location for this site in your browser settings, then try again."
            : "Could not access your live location. Please search instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    );
  }

  const mapCenter: [number, number] = point
    ? [point.latitude, point.longitude]
    : [KATHMANDU_CENTER.latitude, KATHMANDU_CENTER.longitude];

  const content = (
    <>
      {expanded && (
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold" style={{ color: "#1A1D21" }}>
              Choose your delivery location
            </p>
            <p className="text-xs" style={{ color: "#5A5F6B" }}>
              Search, tap the map, or use your live location.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
            style={{ border: "1px solid #E5E7EB", color: "#5A5F6B" }}
          >
            <Minimize2 className="h-4 w-4" /> Close
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "#9CA3AF" }}
          />
          <input
            type="text"
            value={query}
            disabled={disabled}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (!disabled && !searching) void handleSearch();
              }
            }}
            placeholder="Search a place, street, or landmark in Nepal"
            className="w-full rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none transition-all duration-300 input-focus-glow"
            style={{
              border: "1px solid #E5E7EB",
              background: "#FFFFFF",
              color: "#1A1D21",
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={disabled || searching}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-60"
          style={{ background: "#2D5A3D" }}
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Search
        </button>
        <button
          type="button"
          onClick={toggleTracking}
          disabled={disabled}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-opacity disabled:opacity-60"
          style={{
            border: `1px solid ${tracking ? "#2D5A3D" : "#E5E7EB"}`,
            color: tracking ? "#2D5A3D" : "#5A5F6B",
            background: tracking ? "rgba(45, 90, 61, 0.06)" : "transparent",
          }}
          title={tracking ? "Stop live location" : "Enable live location"}
        >
          {tracking ? (
            <span className="relative flex h-4 w-4 items-center justify-center">
              <span
                className="absolute inline-flex h-3 w-3 animate-ping rounded-full opacity-60"
                style={{ background: "#2D5A3D" }}
              />
              <span
                className="relative inline-flex h-2.5 w-2.5 rounded-full"
                style={{ background: "#2D5A3D" }}
              />
            </span>
          ) : (
            <Crosshair className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">
            {tracking ? "Tracking live" : "Live location"}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          disabled={disabled}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-opacity disabled:opacity-60"
          style={{ border: "1px solid #E5E7EB", color: "#5A5F6B" }}
          title={expanded ? "Close full screen map" : "Maximize map"}
        >
          {expanded ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
          <span className="hidden lg:inline">
            {expanded ? "Close" : "Expand"}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {POPULAR_LOCATIONS.slice(0, 6).map((city) => (
          <button
            key={city.name}
            type="button"
            disabled={disabled || searching || resolving}
            onClick={() => void selectPopularCity(city)}
            className="rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:opacity-60"
            style={{
              background: "rgba(45, 90, 61, 0.06)",
              color: "#2D5A3D",
            }}
          >
            {city.name}
          </button>
        ))}
      </div>

      {results.length > 0 && (
        <ul
          className="max-h-56 overflow-y-auto rounded-xl"
          style={{ border: "1px solid #E5E7EB", background: "#FFFFFF" }}
        >
          {results.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => selectResult(result)}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-black/[0.03]"
              >
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "#2D5A3D" }}
                />
                <span className="min-w-0">
                  <span
                    className="block truncate text-sm font-medium"
                    style={{ color: "#1A1D21" }}
                  >
                    {result.name || result.displayName}
                  </span>
                  <span
                    className="block text-xs"
                    style={{ color: "#5A5F6B" }}
                  >
                    {result.displayName}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasSearched && results.length === 0 && searching && (
        <p className="text-xs" style={{ color: "#5A5F6B" }}>
          Searching OpenStreetMap…
        </p>
      )}

      <div
        className={
          expanded
            ? "relative z-0 h-[calc(100vh-260px)] min-h-[420px] w-full overflow-hidden rounded-xl"
            : "relative z-0 h-[320px] w-full overflow-hidden rounded-xl"
        }
        style={{ border: "1px solid #E5E7EB" }}
      >
        <MapContainer
          center={mapCenter}
          zoom={point ? 15 : 12}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <MapClickHandler
            onPick={(lat, lng) => {
              if (!disabled) {
                stopTracking();
                void resolveCoordinates(lat, lng);
              }
            }}
          />
          <MapView latitude={latitude} longitude={longitude} />
          <MapResize expanded={expanded} />
          {point && (
            <Marker
              position={[point.latitude, point.longitude]}
              icon={markerIcon}
              draggable={!disabled}
              eventHandlers={{
                dragend: (event) => {
                  const marker = event.target as L.Marker;
                  const next = marker.getLatLng();
                  void resolveCoordinates(next.lat, next.lng);
                },
              }}
            />
          )}
        </MapContainer>

        {!expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold shadow-sm"
            style={{ color: "#2D5A3D", border: "1px solid #E5E7EB" }}
            title="Maximize map"
          >
            <Maximize2 className="h-3.5 w-3.5" /> Maximize
          </button>
        )}

        {resolving && (
          <div
            className="absolute inset-0 z-[500] flex items-center justify-center"
            style={{ background: "rgba(250, 251, 252, 0.72)" }}
          >
            <Loader2
              className="h-6 w-6 animate-spin"
              style={{ color: "#2D5A3D" }}
            />
          </div>
        )}
      </div>

      <p className="text-xs" style={{ color: "#9CA3AF" }}>
        Press Enter or tap Search. Tap the map or drag the pin to fine-tune the
        exact delivery point. Location access is requested so we can find where
        you are right now. Search results © OpenStreetMap contributors.
      </p>

      {point && (
        <div
          className="rounded-xl p-3 text-sm"
          style={{ background: "rgba(45, 90, 61, 0.06)" }}
        >
          <p className="flex items-center gap-1.5 font-semibold" style={{ color: "#2D5A3D" }}>
            <MapPin className="h-4 w-4" />
            {value?.displayName || value?.address || "Pinned delivery location"}
          </p>
          <p className="mt-1 text-xs" style={{ color: "#5A5F6B" }}>
            {[value?.address, value?.city, value?.state, value?.postalCode]
              .filter(Boolean)
              .join(", ") || "Address details captured from the map"}
          </p>
          <p className="mt-1 font-mono text-[11px]" style={{ color: "#9CA3AF" }}>
            {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
          </p>
        </div>
      )}

      {error && (
        <p className="text-xs" style={{ color: "#B54A4A" }}>
          {error}
        </p>
      )}
    </>
  );

  if (expanded && typeof document !== "undefined") {
    return createPortal(
      <div className="fixed inset-0 z-[9999] overflow-y-auto bg-white p-4 sm:p-6">
        <div className="mx-auto w-full max-w-6xl space-y-3">{content}</div>
      </div>,
      document.body,
    );
  }

  return <div className="space-y-3">{content}</div>;
}
