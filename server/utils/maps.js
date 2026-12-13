const EARTH_RADIUS_KM = 6371;
const CACHE_TTL_MS = 90 * 1000;
const routeCache = new Map();

const FALLBACK_SPEED_KMH = {
  car: 28,
  bike: 22,
  walk: 5,
  transit: 20,
};

const GOOGLE_MODE_MAP = {
  car: "driving",
  bike: "bicycling",
  walk: "walking",
  transit: "transit",
};

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

// Haversine formula for straight-line distance in kilometers
export function getStraightLineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function computeFallbackRoute(fromLat, fromLng, toLat, toLng, travelMode) {
  const straightKm = getStraightLineKm(fromLat, fromLng, toLat, toLng);
  // Multiply straight-line distance by 1.25 to approximate road turns
  const roadKm = Math.round(straightKm * 1.25 * 10) / 10;
  const speed = FALLBACK_SPEED_KMH[travelMode] || FALLBACK_SPEED_KMH.car;
  const travelMins = Math.max(1, Math.round((roadKm / speed) * 60));

  return {
    distanceKm: roadKm,
    travelMins,
    usedFallback: true,
  };
}

export async function getTravelEstimate({
  fromLat,
  fromLng,
  toLat,
  toLng,
  travelMode = "car",
}) {
  const cacheKey = [
    fromLat.toFixed(3),
    fromLng.toFixed(3),
    toLat.toFixed(3),
    toLng.toFixed(3),
    travelMode,
  ].join(":");

  const cached = routeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let estimate = null;
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (apiKey) {
    try {
      const googleMode = GOOGLE_MODE_MAP[travelMode] || "driving";
      const params = new URLSearchParams({
        origins: `${fromLat},${fromLng}`,
        destinations: `${toLat},${toLng}`,
        mode: googleMode,
        departure_time: "now",
        key: apiKey,
      });

      if (googleMode === "driving") {
        params.set("traffic_model", "best_guess");
      }

      const response = await fetch(
        `https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`
      );
      const data = await response.json();
      const element = data?.rows?.[0]?.elements?.[0];

      if (data.status === "OK" && element?.status === "OK") {
        const distanceKm = Math.round((element.distance.value / 1000) * 10) / 10;
        const durationSecs = element.duration_in_traffic?.value || element.duration.value;
        const travelMins = Math.max(1, Math.round(durationSecs / 60));
        estimate = { distanceKm, travelMins, usedFallback: false };
      }
    } catch (error) {
      // Fall back to straight-line estimate if Maps API request fails
    }
  }

  if (!estimate) {
    estimate = computeFallbackRoute(fromLat, fromLng, toLat, toLng, travelMode);
  }

  routeCache.set(cacheKey, {
    value: estimate,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return estimate;
}

export async function geocodeAddress(address) {
  const trimmed = address.trim();
  if (!trimmed) return null;

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey) {
    try {
      const params = new URLSearchParams({ address: trimmed, key: apiKey });
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`
      );
      const data = await res.json();
      const loc = data?.results?.[0]?.geometry?.location;
      if (loc) {
        return {
          lat: loc.lat,
          lng: loc.lng,
          formattedAddress: data.results[0].formatted_address,
        };
      }
    } catch (error) {
      // Fall through to free OpenStreetMap Nominatim lookup
    }
  }

  try {
    const params = new URLSearchParams({
      q: trimmed,
      format: "json",
      limit: "1",
    });
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: { "User-Agent": "QLess-Queue-App/1.0" } }
    );
    const items = await res.json();
    if (Array.isArray(items) && items.length > 0) {
      return {
        lat: Number(items[0].lat),
        lng: Number(items[0].lon),
        formattedAddress: items[0].display_name,
      };
    }
  } catch (error) {
    return null;
  }

  return null;
}

export function clearRouteCache() {
  routeCache.clear();
}
