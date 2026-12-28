import { env, hasTmdbKey } from "../config/env.js";
const TMDB_ATTRIBUTION = "This product uses the TMDB API but is not endorsed or certified by TMDB.";
const SUPPORTED_LANGS = [
  "en",
  "hi",
  "te",
  "ta",
  "ml",
  "kn"
];
const LANG_MAP = {
  te: { code: "te", label: "Telugu" },
  hi: { code: "hi", label: "Hindi" },
  en: { code: "en", label: "English" },
  ta: { code: "ta", label: "Tamil" },
  ml: { code: "ml", label: "Malayalam" },
  kn: { code: "kn", label: "Kannada" }
};
const LIST_CACHE_TTL_MS = 30 * 60 * 1e3;
const DETAIL_CACHE_TTL_MS = 60 * 60 * 1e3;
const SEARCH_CACHE_TTL_MS = 10 * 60 * 1e3;
const teluguCache = /* @__PURE__ */ new Map();
const catalogCache = /* @__PURE__ */ new Map();
const detailCache = /* @__PURE__ */ new Map();
const searchCache = /* @__PURE__ */ new Map();
function slugify(text, suffix) {
  return `${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${suffix}`;
}
function isoDateOffset(days) {
  const dt = /* @__PURE__ */ new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}
function pickTrailerKey(videos) {
  const list = videos?.results || [];
  const officialTrailer = list.find(
    (v) => v.site === "YouTube" && v.type === "Trailer" && v.official
  );
  if (officialTrailer) return officialTrailer.key;
  const anyTrailer = list.find((v) => v.site === "YouTube" && v.type === "Trailer");
  if (anyTrailer) return anyTrailer.key;
  const teaser = list.find((v) => v.site === "YouTube" && v.type === "Teaser");
  return teaser?.key;
}
function extractPostersByLanguage(images) {
  const map = {};
  const bestScore = {};
  const posters = images?.posters || [];
  for (const img of posters) {
    if (!img.file_path || !img.iso_639_1) continue;
    const code = img.iso_639_1.toLowerCase();
    if (!SUPPORTED_LANGS.includes(code)) continue;
    const score = (img.vote_average || 0) * 10 + (img.vote_count || 0);
    if (bestScore[code] === void 0 || score > bestScore[code]) {
      bestScore[code] = score;
      map[code] = `https://image.tmdb.org/t/p/w500${img.file_path}`;
    }
  }
  return map;
}
function resolvePosterForLang(movie, lang) {
  const basePoster = movie.originalPosterUrl || movie.posterUrl;
  const preferred = lang === "all" ? movie.postersByLanguage?.[movie.originalLanguage] || basePoster : movie.postersByLanguage?.[lang] || basePoster;
  return {
    ...movie,
    originalPosterUrl: basePoster,
    posterUrl: preferred || basePoster
  };
}
function mapDetailToMovie(item, detail, statusHint) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const langKey = (detail?.original_language || item.original_language || "en").toLowerCase();
  const langInfo = LANG_MAP[langKey] || { code: "en", label: langKey.toUpperCase() };
  const title = detail?.title || item.title || "Untitled";
  const originalTitle = detail?.original_title || item.original_title;
  const overview = detail?.overview || item.overview || "Synopsis unavailable from TMDB.";
  const posterPath = detail?.poster_path ?? item.poster_path ?? null;
  const backdropPath = detail?.backdrop_path ?? item.backdrop_path ?? null;
  const releaseDate = detail?.release_date || item.release_date || "";
  const voteAvg = detail?.vote_average ?? item.vote_average;
  const isUpcoming = statusHint ? statusHint === "COMING_SOON" : releaseDate ? releaseDate > now.slice(0, 10) : true;
  const director = detail?.credits?.crew?.find((c) => c.job === "Director")?.name || "Not listed";
  const cast = (detail?.credits?.cast || []).slice(0, 8).map((c) => ({
    name: c.name,
    role: c.character || "Cast",
    profileUrl: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : void 0
  }));
  const postersByLanguage = extractPostersByLanguage(detail?.images);
  const originalPosterUrl = posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : "";
  const numericRating = typeof voteAvg === "number" && voteAvg > 0 ? Number(voteAvg.toFixed(1)) : null;
  return {
    id: `tmdb_${item.id}`,
    slug: `tmdb-${item.id}`,
    tmdbId: item.id,
    title,
    teluguTitle: langKey === "te" && originalTitle ? originalTitle : void 0,
    tagline: detail?.tagline || void 0,
    synopsis: overview,
    originalLanguage: langInfo.code,
    languageLabel: langInfo.label,
    genres: (detail?.genres || []).map((g) => g.name).filter(Boolean),
    durationMinutes: detail?.runtime && detail.runtime > 0 ? detail.runtime : 140,
    certification: "UA",
    releaseDate,
    releaseDateConfirmed: Boolean(releaseDate),
    status: isUpcoming ? "COMING_SOON" : "NOW_SHOWING",
    formats: ["2D"],
    rating: numericRating,
    ratingSource: "TMDB",
    posterUrl: postersByLanguage[langInfo.code] || originalPosterUrl,
    originalPosterUrl,
    postersByLanguage,
    backdropUrl: backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : "",
    trailerYoutubeKey: pickTrailerKey(detail?.videos),
    cast,
    director,
    featured: !isUpcoming,
    trending: true,
    popular: true,
    topRated: (numericRating || 0) >= 7.2,
    blockbuster: (numericRating || 0) >= 7.5,
    bookable: false,
    createdAt: now,
    updatedAt: now
  };
}
async function fetchTmdbJson(pathname, params) {
  const url = new URL(`https://api.themoviedb.org/3${pathname}`);
  url.searchParams.set("api_key", env.tmdbApiKey);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const resp = await fetch(url.toString(), {
    signal: AbortSignal.timeout(1e4),
    headers: { Accept: "application/json" }
  });
  if (resp.status === 401) {
    throw new Error("TMDB_INVALID_KEY");
  }
  if (!resp.ok) {
    throw new Error(`TMDB_HTTP_${resp.status}`);
  }
  return await resp.json();
}
async function fetchTmdbMovieDetail(tmdbId) {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return {
      configured: hasTmdbKey(),
      error: "Invalid TMDB movie ID.",
      cached: false,
      movie: null,
      attribution: TMDB_ATTRIBUTION
    };
  }
  if (!hasTmdbKey()) {
    return {
      configured: false,
      missingKey: true,
      error: "TMDB_API_KEY is missing. Add TMDB_API_KEY to backend/.env (kept out of Git) or Settings -> Secrets to load live movie details.",
      cached: false,
      movie: null,
      attribution: TMDB_ATTRIBUTION
    };
  }
  const cached = detailCache.get(tmdbId);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      configured: true,
      cached: true,
      movie: cached.value,
      attribution: TMDB_ATTRIBUTION
    };
  }
  try {
    const detail = await fetchTmdbJson(`/movie/${tmdbId}`, {
      append_to_response: "credits,videos,images",
      include_image_language: "te,hi,ta,ml,kn,en,null",
      language: "en-US"
    });
    const movie = mapDetailToMovie(detail, detail);
    detailCache.set(tmdbId, { value: movie, expiresAt: Date.now() + DETAIL_CACHE_TTL_MS });
    return {
      configured: true,
      cached: false,
      movie,
      attribution: TMDB_ATTRIBUTION
    };
  } catch (err) {
    const isInvalid = err instanceof Error && err.message === "TMDB_INVALID_KEY";
    return {
      configured: true,
      error: isInvalid ? "TMDB rejected the API key (401). Please check TMDB_API_KEY in backend/.env or Settings -> Secrets." : "Unable to fetch this movie from TMDB right now. Please try again shortly.",
      cached: false,
      movie: null,
      attribution: TMDB_ATTRIBUTION
    };
  }
}
async function enrichDiscoverList(items, statusHint, limit = 10, targetLang = "all") {
  const slice = items.filter((item) => item.poster_path || item.backdrop_path).slice(0, limit);
  const enriched = await Promise.all(
    slice.map(async (item) => {
      const existing = detailCache.get(item.id);
      if (existing && existing.expiresAt > Date.now()) {
        return resolvePosterForLang({ ...existing.value, status: statusHint }, targetLang);
      }
      try {
        const detail = await fetchTmdbJson(`/movie/${item.id}`, {
          append_to_response: "credits,videos,images",
          include_image_language: "te,hi,ta,ml,kn,en,null",
          language: "en-US"
        });
        const movie = mapDetailToMovie(item, detail, statusHint);
        detailCache.set(item.id, { value: movie, expiresAt: Date.now() + DETAIL_CACHE_TTL_MS });
        return resolvePosterForLang(movie, targetLang);
      } catch {
        return resolvePosterForLang(mapDetailToMovie(item, null, statusHint), targetLang);
      }
    })
  );
  return enriched;
}
function dedupeMovies(list) {
  const seen = /* @__PURE__ */ new Set();
  return list.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}
function interleaveByLanguage(movies) {
  const buckets = /* @__PURE__ */ new Map();
  for (const m of movies) {
    if (!buckets.has(m.originalLanguage)) buckets.set(m.originalLanguage, []);
    buckets.get(m.originalLanguage).push(m);
  }
  const order = ["en", "hi", "te", "ta", "ml", "kn"];
  const keys = order.filter((k) => buckets.has(k));
  const result = [];
  let idx = 0;
  let added = true;
  while (added) {
    added = false;
    for (const k of keys) {
      const b = buckets.get(k);
      if (idx < b.length) {
        result.push(b[idx]);
        added = true;
      }
    }
    idx += 1;
  }
  return result;
}
async function fetchMultiLanguageCatalog(rawLang = "all", forceRefresh = false) {
  const lang = rawLang === "all" || SUPPORTED_LANGS.includes(rawLang) ? rawLang : "all";
  if (!hasTmdbKey()) {
    return {
      configured: false,
      missingKey: true,
      error: "TMDB_API_KEY is missing. Set TMDB_API_KEY in backend/.env (excluded from Git) or Settings -> Secrets to stream live multi-language movies from TMDB.",
      cached: false,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      attribution: TMDB_ATTRIBUTION,
      language: lang,
      hero: [],
      nowShowing: [],
      trending: [],
      upcoming: []
    };
  }
  const cacheKey = `catalog_${lang}_${isoDateOffset(0)}`;
  if (!forceRefresh) {
    const cached = catalogCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.value, cached: true };
    }
  }
  const today = isoDateOffset(0);
  const ninetyDaysAgo = isoDateOffset(-90);
  const tomorrow = isoDateOffset(1);
  const nextYear = isoDateOffset(365);
  try {
    if (lang === "all") {
      const perLangResults = await Promise.all(
        SUPPORTED_LANGS.map(async (code) => {
          const [nowRes2, trendRes2, upRes2] = await Promise.all([
            fetchTmdbJson("/discover/movie", {
              with_original_language: code,
              region: "IN",
              "primary_release_date.gte": ninetyDaysAgo,
              "primary_release_date.lte": today,
              sort_by: "popularity.desc",
              page: "1",
              include_adult: "false"
            }),
            fetchTmdbJson("/discover/movie", {
              with_original_language: code,
              region: "IN",
              sort_by: "popularity.desc",
              page: "1",
              include_adult: "false"
            }),
            fetchTmdbJson("/discover/movie", {
              with_original_language: code,
              region: "IN",
              "primary_release_date.gte": tomorrow,
              "primary_release_date.lte": nextYear,
              sort_by: "popularity.desc",
              page: "1",
              include_adult: "false"
            })
          ]);
          const [nowM, trendM, upM] = await Promise.all([
            enrichDiscoverList(nowRes2.results || [], "NOW_SHOWING", 3, "all"),
            enrichDiscoverList(trendRes2.results || [], "NOW_SHOWING", 3, "all"),
            enrichDiscoverList(upRes2.results || [], "COMING_SOON", 3, "all")
          ]);
          return { nowM, trendM, upM };
        })
      );
      const nowShowing2 = dedupeMovies(interleaveByLanguage(perLangResults.flatMap((r) => r.nowM)));
      const trending2 = dedupeMovies(interleaveByLanguage(perLangResults.flatMap((r) => r.trendM)));
      const upcoming2 = dedupeMovies(interleaveByLanguage(perLangResults.flatMap((r) => r.upM)));
      const heroCandidates = interleaveByLanguage(
        dedupeMovies([...nowShowing2, ...trending2]).filter((m) => m.backdropUrl)
      );
      const payload2 = {
        configured: true,
        cached: false,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        attribution: TMDB_ATTRIBUTION,
        language: "all",
        hero: heroCandidates.slice(0, 6),
        nowShowing: nowShowing2,
        trending: trending2,
        upcoming: upcoming2
      };
      catalogCache.set(cacheKey, { value: payload2, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
      return payload2;
    }
    const [nowRes, trendRes, upRes] = await Promise.all([
      fetchTmdbJson("/discover/movie", {
        with_original_language: lang,
        region: "IN",
        "primary_release_date.gte": ninetyDaysAgo,
        "primary_release_date.lte": today,
        sort_by: "popularity.desc",
        page: "1",
        include_adult: "false"
      }),
      fetchTmdbJson("/discover/movie", {
        with_original_language: lang,
        region: "IN",
        sort_by: "popularity.desc",
        page: "1",
        include_adult: "false"
      }),
      fetchTmdbJson("/discover/movie", {
        with_original_language: lang,
        region: "IN",
        "primary_release_date.gte": tomorrow,
        "primary_release_date.lte": nextYear,
        sort_by: "popularity.desc",
        page: "1",
        include_adult: "false"
      })
    ]);
    const [nowShowing, trending, upcoming] = await Promise.all([
      enrichDiscoverList(nowRes.results || [], "NOW_SHOWING", 10, lang),
      enrichDiscoverList(trendRes.results || [], "NOW_SHOWING", 10, lang),
      enrichDiscoverList(upRes.results || [], "COMING_SOON", 10, lang)
    ]);
    const hero = dedupeMovies([...nowShowing, ...trending]).filter((m) => m.backdropUrl).slice(0, 5);
    const payload = {
      configured: true,
      cached: false,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      attribution: TMDB_ATTRIBUTION,
      language: lang,
      hero,
      nowShowing,
      trending,
      upcoming
    };
    catalogCache.set(cacheKey, { value: payload, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
    return payload;
  } catch (err) {
    const isInvalid = err instanceof Error && err.message === "TMDB_INVALID_KEY";
    return {
      configured: true,
      error: isInvalid ? "TMDB rejected the API key (401). Please verify TMDB_API_KEY in backend/.env or Settings -> Secrets." : "Could not reach TMDB right now. Please try again in a moment.",
      cached: false,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      attribution: TMDB_ATTRIBUTION,
      language: lang,
      hero: [],
      nowShowing: [],
      trending: [],
      upcoming: []
    };
  }
}
async function searchTmdbMovies(query, rawLang = "all") {
  const q = query.trim().slice(0, 80);
  if (!hasTmdbKey() || q.length < 2) {
    return { configured: hasTmdbKey(), movies: [] };
  }
  const lang = rawLang === "all" || SUPPORTED_LANGS.includes(rawLang) ? rawLang : "all";
  const key = `${q.toLowerCase()}:${lang}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { configured: true, movies: cached.value };
  }
  try {
    const res = await fetchTmdbJson("/search/movie", {
      query: q,
      region: "IN",
      include_adult: "false",
      page: "1"
    });
    const filtered = (res.results || []).filter((item) => {
      if (lang === "all") return true;
      return (item.original_language || "").toLowerCase() === lang;
    });
    const movies = await enrichDiscoverList(filtered, "NOW_SHOWING", 6, lang);
    searchCache.set(key, { value: movies, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS });
    return { configured: true, movies };
  } catch {
    return { configured: true, movies: [] };
  }
}
async function fetchTeluguCatalog(forceRefresh = false) {
  if (!hasTmdbKey()) {
    return {
      configured: false,
      missingKey: true,
      error: "TMDB_API_KEY is missing. Set TMDB_API_KEY in backend/.env (excluded from Git) or Settings -> Secrets to enable live Telugu Now Showing, Popular, and Upcoming movies.",
      cached: false,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      attribution: TMDB_ATTRIBUTION,
      nowShowing: [],
      popular: [],
      upcoming: []
    };
  }
  const cacheKey = `telugu_in_${isoDateOffset(0)}`;
  if (!forceRefresh) {
    const cached = teluguCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.value, cached: true };
    }
  }
  const multi = await fetchMultiLanguageCatalog("te", forceRefresh);
  const payload = {
    configured: multi.configured,
    missingKey: multi.missingKey,
    error: multi.error,
    cached: multi.cached,
    fetchedAt: multi.fetchedAt,
    attribution: TMDB_ATTRIBUTION,
    nowShowing: multi.nowShowing,
    popular: multi.trending,
    upcoming: multi.upcoming
  };
  if (multi.configured && !multi.error) {
    teluguCache.set(cacheKey, { value: payload, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
  }
  return payload;
}
async function fetchMoviesFromTmdb(languages = ["te", "hi", "en", "ta", "ml", "kn"]) {
  if (!hasTmdbKey()) {
    return {
      movies: [],
      error: "TMDB_API_KEY is not configured in backend/.env or server environment secrets. Add it to import live TMDB titles automatically."
    };
  }
  const results = [];
  const seenIds = /* @__PURE__ */ new Set();
  for (const lang of languages) {
    const info = LANG_MAP[lang];
    if (!info) continue;
    try {
      const payload = await fetchTmdbJson("/discover/movie", {
        with_original_language: lang,
        region: "IN",
        sort_by: "popularity.desc",
        page: "1",
        include_adult: "false"
      });
      for (const item of (payload.results || []).slice(0, 5)) {
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        try {
          const detail = await fetchTmdbJson(`/movie/${item.id}`, {
            append_to_response: "credits,videos,images",
            include_image_language: "te,hi,ta,ml,kn,en,null",
            language: "en-US"
          });
          const mapped = mapDetailToMovie(item, detail);
          results.push({
            ...mapped,
            slug: slugify(mapped.title, item.id)
          });
        } catch {
        }
      }
    } catch {
    }
  }
  return { movies: results };
}
export {
  TMDB_ATTRIBUTION,
  fetchMoviesFromTmdb,
  fetchMultiLanguageCatalog,
  fetchTeluguCatalog,
  fetchTmdbMovieDetail,
  searchTmdbMovies
};
