import crypto from "crypto";
import { store } from "../config/store.js";
import {
  fetchMultiLanguageCatalog,
  fetchTeluguCatalog,
  fetchTmdbMovieDetail,
  searchTmdbMovies
} from "../services/tmdb.js";

export function listMovies(req, res) {
  const db = store.read();
  const q = String(req.query.q || "").trim().toLowerCase();
  const language = String(req.query.language || "").trim().toLowerCase();
  const genre = String(req.query.genre || "").trim().toLowerCase();
  const status = String(req.query.status || "").trim().toUpperCase();
  const format = String(req.query.format || "").trim().toUpperCase();
  const sort = String(req.query.sort || "popular");
  const bookableMovieIds = new Set(db.shows.filter((s) => s.active && !s.cancelled).map((s) => s.movieId));
  let list = db.movies.filter((m) => m.status !== "ARCHIVED");
  if (q) {
    list = list.filter(
      (m) => m.title.toLowerCase().includes(q) || (m.teluguTitle || "").toLowerCase().includes(q) || m.genres.some((g) => g.toLowerCase().includes(q)) || m.director.toLowerCase().includes(q)
    );
  }
  if (language && language !== "all") {
    list = list.filter((m) => m.originalLanguage === language || m.languageLabel.toLowerCase() === language);
  }
  if (genre && genre !== "all") {
    list = list.filter((m) => m.genres.some((g) => g.toLowerCase() === genre));
  }
  if (status && status !== "ALL") {
    list = list.filter((m) => m.status === status);
  }
  if (format && format !== "ALL") {
    list = list.filter((m) => m.formats.some((f) => f.toUpperCase() === format));
  }
  if (sort === "release") {
    list = [...list].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  } else if (sort === "title") {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  } else if (sort === "duration") {
    list = [...list].sort((a, b) => a.durationMinutes - b.durationMinutes);
  } else {
    list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.trending) - Number(a.trending));
  }
  const enriched = list.map((m) => ({
    ...m,
    bookable: bookableMovieIds.has(m.id),
    showCount: db.shows.filter((s) => s.movieId === m.id && s.active && !s.cancelled).length
  }));
  res.json({ success: true, data: enriched });
}

export function getFeaturedMovies(_req, res) {
  const db = store.read();
  const bookableMovieIds = new Set(db.shows.filter((s) => s.active && !s.cancelled).map((s) => s.movieId));
  const featured = db.movies.filter((m) => m.featured && m.status !== "ARCHIVED").slice(0, 4).map((m) => ({ ...m, bookable: bookableMovieIds.has(m.id) }));
  res.json({ success: true, data: featured });
}

export function getRecommendations(req, res) {
  const limit = Math.min(12, Math.max(3, Number(req.query.limit || 6)));
  const db = store.read();
  const bookableMovieIds = new Set(db.shows.filter((s) => s.active && !s.cancelled).map((s) => s.movieId));
  const activeMovies = db.movies.filter((m) => m.status !== "ARCHIVED");
  if (!req.user) {
    const popular = [...activeMovies].sort((a, b) => (b.rating || 0) - (a.rating || 0) + (b.blockbuster ? 1 : 0) - (a.blockbuster ? 1 : 0)).slice(0, limit).map((m) => ({
      ...m,
      bookable: bookableMovieIds.has(m.id),
      recommendationReason: m.blockbuster ? "Popular blockbuster on IMOVIES" : `Top rated ${m.languageLabel} pick`,
      matchScore: 0
    }));
    res.json({
      success: true,
      data: {
        personalized: false,
        basis: {
          bookingCount: 0,
          favouriteCount: 0,
          topGenres: [],
          topLanguages: []
        },
        movies: popular
      }
    });
    return;
  }
  const confirmedBookings = db.bookings.filter((b) => b.userId === req.user.id && b.status === "CONFIRMED");
  const userFavourites = db.favourites.filter((f) => f.userId === req.user.id);
  const watchedMovieIds = new Set(confirmedBookings.map((b) => b.movieId));
  const favouriteMovieIds = new Set(userFavourites.map((f) => f.movieId));
  const genreWeights = /* @__PURE__ */ new Map();
  const langWeights = /* @__PURE__ */ new Map();
  const directorWeights = /* @__PURE__ */ new Map();
  const movieMap = new Map(db.movies.map((m) => [m.id, m]));
  for (const b of confirmedBookings) {
    const m = movieMap.get(b.movieId);
    if (!m) continue;
    langWeights.set(m.originalLanguage, (langWeights.get(m.originalLanguage) || 0) + 3);
    for (const g of m.genres) {
      genreWeights.set(g, (genreWeights.get(g) || 0) + 3);
    }
    if (m.director) {
      directorWeights.set(m.director, (directorWeights.get(m.director) || 0) + 2);
    }
  }
  for (const f of userFavourites) {
    const m = movieMap.get(f.movieId);
    if (!m) continue;
    langWeights.set(m.originalLanguage, (langWeights.get(m.originalLanguage) || 0) + 2);
    for (const g of m.genres) {
      genreWeights.set(g, (genreWeights.get(g) || 0) + 2);
    }
  }
  if (req.user.preferredLanguage) {
    langWeights.set(
      req.user.preferredLanguage,
      (langWeights.get(req.user.preferredLanguage) || 0) + 1
    );
  }
  const hasHistory = confirmedBookings.length > 0 || userFavourites.length > 0;
  const topGenres = Array.from(genreWeights.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  const langLabelMap = {
    te: "Telugu",
    hi: "Hindi",
    en: "English",
    ta: "Tamil",
    ml: "Malayalam",
    kn: "Kannada"
  };
  const topLanguages = Array.from(langWeights.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([code]) => langLabelMap[code] || code.toUpperCase());
  const scored = activeMovies.filter((m) => !watchedMovieIds.has(m.id)).map((m) => {
    let score = 0;
    const reasons = [];
    const lWeight = langWeights.get(m.originalLanguage) || 0;
    if (lWeight > 0) {
      score += lWeight * 3;
      reasons.push(m.languageLabel);
    }
    const matchedGenres = m.genres.filter((g) => genreWeights.has(g));
    if (matchedGenres.length > 0) {
      const gSum = matchedGenres.reduce((s, g) => s + (genreWeights.get(g) || 0), 0);
      score += gSum * 4;
      reasons.unshift(matchedGenres.slice(0, 2).join(" · "));
    }
    if (m.director && directorWeights.has(m.director)) {
      score += (directorWeights.get(m.director) || 0) * 5;
      reasons.push(`Dir. ${m.director}`);
    }
    if (favouriteMovieIds.has(m.id)) {
      score += 4;
    }
    if (bookableMovieIds.has(m.id)) {
      score += 3;
    }
    if (m.rating) {
      score += m.rating;
    }
    if (m.trending || m.blockbuster) {
      score += 2;
    }
    const recommendationReason = hasHistory && reasons.length > 0 ? `Matches your ${reasons.slice(0, 2).join(" · ")} taste` : m.blockbuster ? "Trending blockbuster pick" : `Rated ${m.rating ? m.rating.toFixed(1) : "high"} · ${m.languageLabel}`;
    return {
      ...m,
      bookable: bookableMovieIds.has(m.id),
      isFavourite: favouriteMovieIds.has(m.id),
      matchScore: Math.round(score),
      recommendationReason
    };
  }).sort((a, b) => b.matchScore - a.matchScore).slice(0, limit);
  res.json({
    success: true,
    data: {
      personalized: hasHistory,
      basis: {
        bookingCount: confirmedBookings.length,
        favouriteCount: userFavourites.length,
        topGenres,
        topLanguages
      },
      movies: scored
    }
  });
}

export function getMovieByIdOrSlug(req, res) {
  const key = String(req.params.idOrSlug);
  const db = store.read();
  const movie = db.movies.find((m) => m.id === key || m.slug === key);
  if (!movie) {
    res.status(404).json({ success: false, message: "Movie not found." });
    return;
  }
  const shows = db.shows.filter((s) => s.movieId === movie.id && s.active && !s.cancelled);
  const fav = req.user ? db.favourites.find((f) => f.userId === req.user.id && f.movieId === movie.id) : void 0;
  res.json({
    success: true,
    data: {
      ...movie,
      bookable: shows.length > 0,
      isFavourite: Boolean(fav),
      notifyOnRelease: Boolean(fav?.notifyOnRelease)
    }
  });
}

export async function getTmdbCatalog(req, res) {
  const lang = String(req.query.lang || "all").toLowerCase();
  const forceRefresh = req.query.refresh === "1";
  const catalog = await fetchMultiLanguageCatalog(lang, forceRefresh);
  res.json({ success: true, data: catalog });
}

export async function searchTmdb(req, res) {
  const q = String(req.query.q || "").trim();
  const lang = String(req.query.lang || "all").toLowerCase();
  const result = await searchTmdbMovies(q, lang);
  res.json({ success: true, data: result });
}

export async function getTmdbTelugu(req, res) {
  const forceRefresh = req.query.refresh === "1";
  const catalog = await fetchTeluguCatalog(forceRefresh);
  res.json({ success: true, data: catalog });
}

export async function getTmdbMovieDetail(req, res) {
  const tmdbId = Number(req.params.tmdbId);
  const result = await fetchTmdbMovieDetail(tmdbId);
  if (!result.movie && result.error && !result.missingKey) {
    res.status(result.configured ? 502 : 200).json({ success: result.configured ? false : true, message: result.error, data: result });
    return;
  }
  res.json({ success: true, data: result });
}

export function getCoupons(_req, res) {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const coupons = store.read().coupons.filter((c) => c.active && c.validFrom <= today && c.validUntil >= today);
  res.json({ success: true, data: coupons });
}

export function getFavourites(req, res) {
  const db = store.read();
  const favs = db.favourites.filter((f) => f.userId === req.user.id);
  const movies = favs.map((f) => {
    const m = db.movies.find((x) => x.id === f.movieId);
    return m ? { ...m, notifyOnRelease: f.notifyOnRelease } : null;
  }).filter(Boolean);
  res.json({ success: true, data: movies });
}

export async function toggleFavourite(req, res) {
  const movieId = String(req.body?.movieId || "");
  const notifyOnly = Boolean(req.body?.notifyOnRelease);
  const out = await store.mutate((db) => {
    if (!db.movies.some((m) => m.id === movieId)) return null;
    const idx = db.favourites.findIndex((f) => f.userId === req.user.id && f.movieId === movieId);
    if (idx >= 0) {
      if (notifyOnly) {
        db.favourites[idx].notifyOnRelease = !db.favourites[idx].notifyOnRelease;
        return { isFavourite: true, notifyOnRelease: db.favourites[idx].notifyOnRelease };
      }
      db.favourites.splice(idx, 1);
      return { isFavourite: false, notifyOnRelease: false };
    }
    db.favourites.push({
      id: `fav_${crypto.randomUUID().slice(0, 8)}`,
      userId: req.user.id,
      movieId,
      notifyOnRelease: notifyOnly,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    return { isFavourite: true, notifyOnRelease: notifyOnly };
  });
  if (!out) {
    res.status(404).json({ success: false, message: "Movie not found." });
    return;
  }
  res.json({ success: true, data: out });
}

export function getNotifications(req, res) {
  const list = store.read().notifications.filter((n) => n.userId === req.user.id).slice(0, 50);
  res.json({ success: true, data: list });
}

export async function markNotificationRead(req, res) {
  const id = String(req.params.id);
  await store.mutate((db) => {
    const n = db.notifications.find((x) => x.id === id && x.userId === req.user.id);
    if (n) n.read = true;
  });
  res.json({ success: true });
}

export async function markAllNotificationsRead(req, res) {
  await store.mutate((db) => {
    for (const n of db.notifications) {
      if (n.userId === req.user.id) n.read = true;
    }
  });
  res.json({ success: true });
}
