import fs from "fs";
import { resolveIndiaCitiesPath } from "../config/paths.js";
const GEONAMES_ATTRIBUTION = "City & town data © GeoNames (CC BY 4.0)";
let loadedCities = null;
const pincodeCache = /* @__PURE__ */ new Map();
const PINCODE_TTL_MS = 24 * 60 * 60 * 1e3;
function getCities() {
  if (loadedCities) return loadedCities;
  try {
    const filePath = resolveIndiaCitiesPath();
    if (!filePath) {
      throw new Error("india-cities.json not found in backend/config or backend/dist/config");
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    loadedCities = JSON.parse(raw);
  } catch (err) {
    console.warn("[GeoNames] Failed to load india-cities.json:", err);
    loadedCities = [];
  }
  return loadedCities;
}
function toResult(c, pincode) {
  return {
    name: c.n,
    state: c.s,
    lat: c.la,
    lng: c.ln,
    population: c.p,
    ...pincode ? { pincode } : {}
  };
}
function groupByState(results) {
  const map = /* @__PURE__ */ new Map();
  for (const r of results) {
    if (!map.has(r.state)) map.set(r.state, []);
    map.get(r.state).push(r);
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([state, cities]) => ({ state, cities }));
}
function findExactIndiaCity(query) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const cities = getCities();
  const exact = cities.find((c) => c.n.toLowerCase() === q);
  if (exact) return toResult(exact);
  const starts = cities.find((c) => c.n.toLowerCase().startsWith(q));
  if (starts) return toResult(starts);
  return null;
}
async function lookupIndiaPincode(pincode) {
  const cached = pincodeCache.get(pincode);
  if (cached && cached.expiresAt > Date.now()) {
    return { results: cached.value };
  }
  try {
    const resp = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
      signal: AbortSignal.timeout(7e3),
      headers: {
        Accept: "application/json",
        "User-Agent": "IMOVIES-Cinema-Discovery/1.0"
      }
    });
    if (!resp.ok) {
      return { results: [], error: "Pincode lookup service is temporarily unavailable." };
    }
    const payload = await resp.json();
    const entry = Array.isArray(payload) ? payload[0] : null;
    if (!entry || entry.Status !== "Success" || !entry.PostOffice?.length) {
      return { results: [], error: `No Indian location found for pincode ${pincode}.` };
    }
    const po = entry.PostOffice[0];
    const cityName = (po.Block && po.Block !== "NA" ? po.Block : po.District || po.Name || pincode).trim();
    const districtName = (po.District || cityName).trim();
    const stateName = (po.State || "India").trim();
    let lat = null;
    let lng = null;
    try {
      const geoUrl = new URL("https://nominatim.openstreetmap.org/search");
      geoUrl.searchParams.set("postalcode", pincode);
      geoUrl.searchParams.set("country", "India");
      geoUrl.searchParams.set("format", "json");
      geoUrl.searchParams.set("limit", "1");
      const geoResp = await fetch(geoUrl.toString(), {
        signal: AbortSignal.timeout(6e3),
        headers: {
          Accept: "application/json",
          "User-Agent": "IMOVIES-Cinema-Discovery/1.0"
        }
      });
      if (geoResp.ok) {
        const geoItems = await geoResp.json();
        if (geoItems.length > 0) {
          const parsedLat = Number(geoItems[0].lat);
          const parsedLng = Number(geoItems[0].lon);
          if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
            lat = parsedLat;
            lng = parsedLng;
          }
        }
      }
    } catch {
    }
    if (lat === null || lng === null) {
      const matched = findExactIndiaCity(cityName) || findExactIndiaCity(districtName) || getCities().find((c) => c.s.toLowerCase() === stateName.toLowerCase());
      if (matched) {
        const resLat = "lat" in matched ? matched.lat : matched.la;
        const resLng = "lng" in matched ? matched.lng : matched.ln;
        lat = resLat;
        lng = resLng;
      }
    }
    if (lat === null || lng === null) {
      return { results: [], error: `Found ${cityName}, ${stateName}, but could not resolve map coordinates.` };
    }
    const displayName = cityName.toLowerCase() === districtName.toLowerCase() ? cityName : `${cityName} (${districtName})`;
    const results = [
      {
        name: displayName,
        state: stateName,
        lat: Number(lat.toFixed(4)),
        lng: Number(lng.toFixed(4)),
        population: 0,
        pincode
      }
    ];
    pincodeCache.set(pincode, { value: results, expiresAt: Date.now() + PINCODE_TTL_MS });
    return { results };
  } catch {
    return { results: [], error: "Pincode lookup timed out. Please try searching by city name." };
  }
}
async function searchIndiaCities(rawQuery, limit = 60) {
  const query = rawQuery.trim().slice(0, 80);
  const clampedLimit = Math.min(120, Math.max(10, limit));
  if (/^\d{6}$/.test(query)) {
    const { results: results2, error } = await lookupIndiaPincode(query);
    return {
      attribution: GEONAMES_ATTRIBUTION,
      query,
      isPincode: true,
      totalMatches: results2.length,
      results: results2,
      groupedByState: groupByState(results2),
      ...error ? { error } : {}
    };
  }
  const cities = getCities();
  if (!query) {
    const top = cities.slice(0, 36).map((c) => toResult(c));
    return {
      attribution: GEONAMES_ATTRIBUTION,
      query: "",
      isPincode: false,
      totalMatches: cities.length,
      results: top,
      groupedByState: groupByState(top)
    };
  }
  const q = query.toLowerCase();
  const prefixMatches = [];
  const containsMatches = [];
  const stateMatches = [];
  for (const c of cities) {
    const nameLower = c.n.toLowerCase();
    const stateLower = c.s.toLowerCase();
    if (nameLower.startsWith(q)) {
      prefixMatches.push(c);
    } else if (nameLower.includes(q)) {
      containsMatches.push(c);
    } else if (stateLower.includes(q)) {
      stateMatches.push(c);
    }
  }
  const combined = [...prefixMatches, ...containsMatches, ...stateMatches];
  const results = combined.slice(0, clampedLimit).map((c) => toResult(c));
  return {
    attribution: GEONAMES_ATTRIBUTION,
    query,
    isPincode: false,
    totalMatches: combined.length,
    results,
    groupedByState: groupByState(results)
  };
}
export {
  GEONAMES_ATTRIBUTION,
  findExactIndiaCity,
  searchIndiaCities
};
