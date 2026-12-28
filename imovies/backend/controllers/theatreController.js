import { store } from "../config/store.js";
import { searchIndiaCities } from "../services/indiaCities.js";
import { findNearbyCinemas, geocodeCity } from "../services/nearbyTheatres.js";
import { computeDynamicPricing } from "../services/pricing.js";
import { getShowViewerCount } from "../services/socketService.js";

export async function searchCities(req, res) {
  const q = String(req.query.q || "").trim();
  const limit = req.query.limit ? Number(req.query.limit) : 60;
  const result = await searchIndiaCities(q, Number.isFinite(limit) ? limit : 60);
  res.json({ success: true, data: result });
}

export async function geocode(req, res) {
  const city = String(req.query.city || "").trim();
  const { result, error } = await geocodeCity(city);
  if (error || !result) {
    res.status(400).json({ success: false, message: error || "City not found." });
    return;
  }
  res.json({ success: true, data: result });
}

export async function getNearbyCinemas(req, res) {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radius = req.query.radius ? Number(req.query.radius) : 12e3;
  const cityLabel = String(req.query.city || "").trim().slice(0, 80);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ success: false, message: "Please provide valid latitude and longitude coordinates." });
    return;
  }
  const { data, error } = await findNearbyCinemas(
    lat,
    lng,
    Number.isFinite(radius) ? radius : 12e3,
    cityLabel
  );
  if (error || !data) {
    res.status(503).json({ success: false, message: error || "Nearby cinema servers are temporarily busy." });
    return;
  }
  res.json({ success: true, data });
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function listTheatres(req, res) {
  const city = String(req.query.city || "").trim().toLowerCase();
  const latParam = req.query.lat !== void 0 ? Number(req.query.lat) : NaN;
  const lngParam = req.query.lng !== void 0 ? Number(req.query.lng) : NaN;
  const hasCoords = Number.isFinite(latParam) && Number.isFinite(lngParam);
  const includeShows = req.query.includeShows === "true" || req.query.includeShows === "1";
  const db = store.read();
  const now = Date.now();
  const movieMap = new Map(db.movies.map((m) => [m.id, m]));
  const screenMap = new Map(db.screens.map((s) => [s.id, s]));
  const theatres = db.theatres.filter((t) => t.active && (!city || city === "all" || t.city.toLowerCase() === city)).map((t) => {
    const screens = db.screens.filter((s) => s.theatreId === t.id && s.active);
    const distanceKm = hasCoords ? haversineKm(latParam, lngParam, t.coordinates.lat, t.coordinates.lng) : void 0;
    const shows = includeShows ? db.shows.filter((s) => s.theatreId === t.id && s.active && !s.cancelled).sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)).slice(0, 8).map((s) => {
      const scr = screenMap.get(s.screenId);
      const totalSeats = scr?.seats.length || 0;
      const bookedCount = db.bookings.filter((b) => b.showId === s.id && b.status === "CONFIRMED").reduce((acc, b) => acc + b.seats.length, 0);
      const lockedCount = db.seatLocks.filter(
        (l) => l.showId === s.id && new Date(l.expiresAt).getTime() > now
      ).length;
      const dp = computeDynamicPricing({ show: s, bookedCount, lockedCount, totalSeats });
      return {
        ...s,
        movieTitle: movieMap.get(s.movieId)?.title || "",
        screenName: scr?.name || "",
        availableSeats: Math.max(0, totalSeats - bookedCount),
        totalSeats,
        occupancyPercent: dp.occupancyPercent,
        dynamicMultiplier: dp.multiplier,
        minPrice: Math.min(...Object.values(dp.effectivePricing))
      };
    }) : void 0;
    return {
      ...t,
      ...distanceKm !== void 0 ? { distanceKm } : {},
      ...shows !== void 0 ? { shows } : {},
      screenCount: screens.length,
      layoutPresets: Array.from(new Set(screens.map((s) => s.layoutPreset))),
      screens: screens.map((s) => ({
        id: s.id,
        name: s.name,
        screenNumber: s.screenNumber,
        layoutPreset: s.layoutPreset,
        seatCount: s.seats.length,
        categories: s.categories
      }))
    };
  });
  if (hasCoords) {
    theatres.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  }
  res.json({ success: true, data: theatres });
}

export function listCities(_req, res) {
  const db = store.read();
  const cities = Array.from(new Set(db.theatres.filter((t) => t.active).map((t) => t.city)));
  res.json({ success: true, data: cities });
}

export function listShows(req, res) {
  const movieId = String(req.query.movieId || "").trim();
  const theatreId = String(req.query.theatreId || "").trim();
  const city = String(req.query.city || "").trim().toLowerCase();
  const date = String(req.query.date || "").trim();
  const db = store.read();
  const now = Date.now();
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t]));
  const screenMap = new Map(db.screens.map((s) => [s.id, s]));
  const movieMap = new Map(db.movies.map((m) => [m.id, m]));
  const shows = db.shows.filter((s) => s.active && !s.cancelled).filter((s) => !movieId || s.movieId === movieId).filter((s) => !theatreId || s.theatreId === theatreId).filter((s) => !date || s.date === date).filter((s) => {
    if (!city || city === "all") return true;
    return theatreMap.get(s.theatreId)?.city.toLowerCase() === city;
  }).map((s) => {
    const theatre = theatreMap.get(s.theatreId);
    const screen = screenMap.get(s.screenId);
    const movie = movieMap.get(s.movieId);
    const bookedCount = db.bookings.filter((b) => b.showId === s.id && b.status === "CONFIRMED").reduce((acc, b) => acc + b.seats.length, 0);
    const lockedCount = db.seatLocks.filter(
      (l) => l.showId === s.id && new Date(l.expiresAt).getTime() > now
    ).length;
    const totalSeats = screen?.seats.length || 0;
    const dynamicPricing = computeDynamicPricing({
      show: s,
      bookedCount,
      lockedCount,
      totalSeats
    });
    return {
      ...s,
      movieTitle: movie?.title || "",
      moviePosterUrl: movie?.posterUrl || "",
      theatreName: theatre?.name || "",
      theatreCity: theatre?.city || "",
      theatreAddress: theatre?.address || "",
      screenName: screen?.name || "",
      layoutPreset: screen?.layoutPreset || "RECTANGULAR",
      availableSeats: Math.max(0, totalSeats - bookedCount),
      totalSeats,
      occupancyPercent: dynamicPricing.occupancyPercent,
      dynamicMultiplier: dynamicPricing.multiplier,
      dynamicPricing,
      minPrice: Math.min(...Object.values(dynamicPricing.effectivePricing))
    };
  }).sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  res.json({ success: true, data: shows });
}

export function getShowSeatmap(req, res) {
  const showId = String(req.params.id);
  const db = store.read();
  const show = db.shows.find((s) => s.id === showId);
  if (!show) {
    res.status(404).json({ success: false, message: "Show not found." });
    return;
  }
  const movie = db.movies.find((m) => m.id === show.movieId);
  const theatre = db.theatres.find((t) => t.id === show.theatreId);
  const screen = db.screens.find((s) => s.id === show.screenId);
  if (!screen) {
    res.status(404).json({ success: false, message: "Screen configuration missing." });
    return;
  }
  const bookedSeats = /* @__PURE__ */ new Set();
  for (const b of db.bookings) {
    if (b.showId === showId && b.status === "CONFIRMED") {
      for (const s of b.seats) bookedSeats.add(s.seatId);
    }
  }
  const now = Date.now();
  const lockedSeats = {};
  for (const lock of db.seatLocks) {
    if (lock.showId === showId && new Date(lock.expiresAt).getTime() > now) {
      lockedSeats[lock.seatId] = {
        byMe: Boolean(req.user && lock.userId === req.user.id),
        expiresAt: lock.expiresAt
      };
    }
  }
  const activeBooking = req.user ? db.bookings.find(
    (b) => b.showId === showId && b.userId === req.user.id && (b.status === "LOCKED" || b.status === "PENDING_PAYMENT") && new Date(b.lockExpiresAt).getTime() > now
  ) || null : null;
  const dynamicPricing = computeDynamicPricing({
    show,
    bookedCount: bookedSeats.size,
    lockedCount: Object.keys(lockedSeats).length,
    totalSeats: screen.seats.length
  });
  const alternateShows = db.shows.filter((s) => s.movieId === show.movieId && s.theatreId === show.theatreId && s.active && !s.cancelled).map((s) => ({ id: s.id, date: s.date, startTime: s.startTime, format: s.format, language: s.language })).sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  res.json({
    success: true,
    data: {
      show: {
        ...show,
        pricing: dynamicPricing.effectivePricing
      },
      dynamicPricing,
      movie: movie ? {
        id: movie.id,
        title: movie.title,
        teluguTitle: movie.teluguTitle,
        posterUrl: movie.posterUrl,
        backdropUrl: movie.backdropUrl,
        durationMinutes: movie.durationMinutes,
        certification: movie.certification
      } : null,
      theatre,
      screen: {
        id: screen.id,
        name: screen.name,
        rows: screen.rows,
        columns: screen.columns,
        layoutPreset: screen.layoutPreset,
        seats: screen.seats
      },
      bookedSeats: Array.from(bookedSeats),
      lockedSeats,
      activeBooking,
      viewerCount: getShowViewerCount(showId),
      alternateShows,
      maxSeatsPerBooking: db.settings.maxSeatsPerBooking,
      seatLockMinutes: db.settings.seatLockMinutes,
      convenienceFeePerTicket: db.settings.convenienceFeePerTicket,
      taxPercent: db.settings.taxPercent
    }
  });
}
