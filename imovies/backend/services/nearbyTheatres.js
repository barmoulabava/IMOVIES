import { findExactIndiaCity } from "./indiaCities.js";
const nearbyCache = /* @__PURE__ */ new Map();
const geocodeCache = /* @__PURE__ */ new Map();
const FRESH_TTL_MS = 30 * 60 * 1e3;
const STALE_TTL_MS = 24 * 60 * 60 * 1e3;
const GEOCODE_TTL_MS = 60 * 60 * 1e3;
const OVERPASS_MIRRORS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter"
];
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
function sanitizeWebsite(raw) {
  if (!raw) return void 0;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
  return void 0;
}
function buildAddress(tags) {
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"] || tags["addr:neighbourhood"],
    tags["addr:city"] || tags["addr:town"] || tags["addr:district"],
    tags["addr:state"],
    tags["addr:postcode"]
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : tags["addr:full"] || "Address not listed on OpenStreetMap";
}
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function geocodeCity(city) {
  const trimmed = city.trim().slice(0, 80);
  if (trimmed.length < 2) {
    return { result: null, error: "Please enter a valid city name." };
  }
  const bundled = findExactIndiaCity(trimmed);
  if (bundled) {
    return {
      result: {
        lat: bundled.lat,
        lng: bundled.lng,
        displayName: `${bundled.name}, ${bundled.state}`,
        state: bundled.state
      }
    };
  }
  const key = trimmed.toLowerCase();
  const cached = geocodeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { result: cached.value };
  }
  try {
    const url = new URL(NOMINATIM_URL);
    url.searchParams.set("q", `${trimmed}, India`);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    const resp = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8e3),
      headers: {
        "User-Agent": "IMOVIES-Cinema-Discovery/1.0",
        Accept: "application/json"
      }
    });
    if (!resp.ok) {
      return { result: null, error: "City lookup service is temporarily unavailable." };
    }
    const items = await resp.json();
    if (!Array.isArray(items) || items.length === 0) {
      return { result: null, error: `Could not find coordinates for "${trimmed}".` };
    }
    const lat = Number(items[0].lat);
    const lng = Number(items[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { result: null, error: "Invalid coordinates returned for this city." };
    }
    const result = { lat, lng, displayName: items[0].display_name };
    geocodeCache.set(key, { value: result, expiresAt: Date.now() + GEOCODE_TTL_MS });
    return { result };
  } catch {
    return { result: null, error: "City search timed out. Please try again." };
  }
}
async function fetchFromOverpassMirrors(query) {
  let lastError = "All Overpass servers failed";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    for (const mirror of OVERPASS_MIRRORS) {
      try {
        const resp = await fetch(mirror, {
          method: "POST",
          signal: AbortSignal.timeout(9e3),
          headers: {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            Accept: "application/json",
            "User-Agent": "IMOVIES-Cinema-Discovery/1.0"
          },
          body: `data=${encodeURIComponent(query)}`
        });
        if (!resp.ok) {
          lastError = `HTTP ${resp.status} from ${new URL(mirror).hostname}`;
          console.warn(`[Overpass] ${lastError} (attempt ${attempt + 1})`);
          continue;
        }
        const text = await resp.text();
        if (!text.trim().startsWith("{")) {
          lastError = `Non-JSON response from ${new URL(mirror).hostname}`;
          console.warn(`[Overpass] ${lastError} (attempt ${attempt + 1})`);
          continue;
        }
        return JSON.parse(text);
      } catch (err) {
        lastError = `${new URL(mirror).hostname}: ${err instanceof Error ? err.message : "timeout"}`;
        console.warn(`[Overpass] ${lastError} (attempt ${attempt + 1})`);
      }
    }
    if (attempt === 0) await delay(450);
  }
  throw new Error(lastError);
}
async function findNearbyCinemas(lat, lng, radiusMeters = 12e3, cityLabel = "") {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { error: "Invalid geographic coordinates." };
  }
  const clampedRadius = Math.min(25e3, Math.max(1e3, Math.round(radiusMeters)));
  const cacheKey = `${lat.toFixed(2)}:${lng.toFixed(2)}:${clampedRadius}`;
  const cached = nearbyCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.freshUntil > now) {
    return { data: { ...cached.value, cached: true, stale: false } };
  }
  const query = `[out:json][timeout:10];(node["amenity"="cinema"](around:${clampedRadius},${lat},${lng});way["amenity"="cinema"](around:${clampedRadius},${lat},${lng}););out center tags 40;`;
  try {
    const payload = await fetchFromOverpassMirrors(query);
    const seen = /* @__PURE__ */ new Set();
    const cinemas = [];
    for (const el of payload.elements || []) {
      const elLat = el.type === "node" ? el.lat : el.center?.lat;
      const elLng = el.type === "node" ? el.lon : el.center?.lon;
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;
      const tags = el.tags || {};
      const name = (tags.name || tags["name:en"] || "").trim();
      if (!name) continue;
      const dedupeKey = `${name.toLowerCase()}:${elLat.toFixed(3)}:${elLng.toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const screensRaw = Number(tags.screen || tags.screens || "");
      const cinemaCity = tags["addr:city"] || tags["addr:town"] || cityLabel || void 0;
      const website = sanitizeWebsite(tags.website || tags["contact:website"]);
      const phone = (tags.phone || tags["contact:phone"] || "").trim() || void 0;
      const bmsQuery = `${name}${cinemaCity ? ` ${cinemaCity}` : ""} BookMyShow`;
      cinemas.push({
        id: `osm_${el.type}_${el.id}`,
        name,
        address: buildAddress(tags),
        lat: elLat,
        lng: elLng,
        distanceKm: haversineKm(lat, lng, elLat, elLng),
        city: cinemaCity,
        operator: tags.operator || tags.brand || void 0,
        screens: Number.isFinite(screensRaw) && screensRaw > 0 ? screensRaw : void 0,
        website,
        phone,
        directionsUrl: `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${elLat},${elLng}`,
        osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        bookMyShowSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(bmsQuery)}`
      });
    }
    cinemas.sort((a, b) => a.distanceKm - b.distanceKm);
    const data = {
      origin: { lat, lng, ...cityLabel ? { label: cityLabel } : {} },
      radiusKm: Number((clampedRadius / 1e3).toFixed(1)),
      cached: false,
      stale: false,
      source: "OpenStreetMap Overpass",
      cinemas: cinemas.slice(0, 25)
    };
    nearbyCache.set(cacheKey, {
      value: data,
      freshUntil: now + FRESH_TTL_MS,
      staleUntil: now + STALE_TTL_MS
    });
    return { data };
  } catch (err) {
    console.warn("[Overpass] All mirrors failed:", err instanceof Error ? err.message : err);
    if (cached && cached.staleUntil > now) {
      return { data: { ...cached.value, cached: true, stale: true } };
    }
    return {
      error: "Nearby cinema map servers are temporarily busy. Please tap Retry in a few seconds or choose another city."
    };
  }
}
export {
  findNearbyCinemas,
  geocodeCity
};
