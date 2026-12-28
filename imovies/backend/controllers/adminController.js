import crypto from "crypto";
import { z } from "zod";
import { hasRazorpayKeys, hasTmdbKey } from "../config/env.js";
import { store } from "../config/store.js";
import { generateSeatsForScreen, minutesToTime, showsOverlap, timeToMinutes } from "../services/seats.js";
import { fetchMoviesFromTmdb } from "../services/tmdb.js";
import { emitAdminAnalyticsUpdate, emitSeatUpdate, emitUserNotification } from "../services/socketService.js";
import { hashPassword, isSafeHttpUrl, sanitizeUser } from "../utils/security.js";

function recordAudit(actor, action, entityType, entityId, details) {
  return {
    id: `aud_${crypto.randomUUID().slice(0, 10)}`,
    actorId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    details,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function getAnalytics(_req, res) {
  const db = store.read();
  const confirmedBookings = db.bookings.filter((b) => b.status === "CONFIRMED");
  const pendingBookings = db.bookings.filter((b) => b.status === "LOCKED" || b.status === "PENDING_PAYMENT");
  const successfulPayments = db.payments.filter((p) => p.status === "SUCCESS");
  const failedPayments = db.payments.filter((p) => p.status === "FAILED");
  const refundedPayments = db.payments.filter((p) => p.status === "REFUNDED");
  const verifiedRevenue = successfulPayments.reduce((sum, p) => sum + p.amount, 0);
  const dailyMap = /* @__PURE__ */ new Map();
  for (let i = 6; i >= 0; i--) {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { date: key.slice(5), revenue: 0, bookings: 0 });
  }
  for (const p of successfulPayments) {
    const key = p.createdAt.slice(0, 10);
    const entry = dailyMap.get(key);
    if (entry) entry.revenue += p.amount;
  }
  for (const b of confirmedBookings) {
    const key = b.createdAt.slice(0, 10);
    const entry = dailyMap.get(key);
    if (entry) entry.bookings += 1;
  }
  const movieCounts = /* @__PURE__ */ new Map();
  for (const b of confirmedBookings) {
    const m = db.movies.find((x) => x.id === b.movieId);
    const key = b.movieId;
    const prev = movieCounts.get(key) || { title: m?.title || "Movie", bookings: 0, revenue: 0 };
    prev.bookings += 1;
    prev.revenue += b.pricing.grandTotal;
    movieCounts.set(key, prev);
  }
  const theatreCounts = /* @__PURE__ */ new Map();
  for (const b of confirmedBookings) {
    const t = db.theatres.find((x) => x.id === b.theatreId);
    const prev = theatreCounts.get(b.theatreId) || { name: t?.name.split("—")[0].trim() || "Theatre", bookings: 0, revenue: 0 };
    prev.bookings += 1;
    prev.revenue += b.pricing.grandTotal;
    theatreCounts.set(b.theatreId, prev);
  }
  const paymentSplit = [
    { name: "Success", value: successfulPayments.length },
    { name: "Failed", value: failedPayments.length },
    { name: "Refunded", value: refundedPayments.length }
  ].filter((x) => x.value > 0);
  const movieMap = new Map(db.movies.map((m) => [m.id, m.title]));
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t.name]));
  const userMap = new Map(db.users.map((u) => [u.id, { name: u.name, email: u.email }]));
  res.json({
    success: true,
    data: {
      stats: {
        movies: db.movies.length,
        theatres: db.theatres.length,
        customers: db.users.filter((u) => u.role === "CLIENT").length,
        totalBookings: db.bookings.length,
        confirmedBookings: confirmedBookings.length,
        pendingBookings: pendingBookings.length,
        checkedInTickets: db.tickets.filter((t) => t.status === "USED").length,
        successfulPayments: successfulPayments.length,
        failedPayments: failedPayments.length,
        refundedPayments: refundedPayments.length,
        verifiedRevenue
      },
      integrations: {
        mongoConnected: store.isMongoConnected(),
        tmdbConfigured: hasTmdbKey(),
        razorpayConfigured: hasRazorpayKeys()
      },
      charts: {
        dailyRevenue: Array.from(dailyMap.values()),
        moviePopularity: Array.from(movieCounts.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
        theatrePerformance: Array.from(theatreCounts.values()).sort((a, b) => b.revenue - a.revenue),
        paymentSplit
      },
      recentBookings: [...db.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map((b) => ({
        id: b.id,
        bookingRef: b.bookingRef,
        movieTitle: movieMap.get(b.movieId) || "",
        theatreName: theatreMap.get(b.theatreId) || "",
        customerName: userMap.get(b.userId)?.name || "Guest",
        seatCount: b.seats.length,
        grandTotal: b.pricing.grandTotal,
        status: b.status,
        createdAt: b.createdAt
      }))
    }
  });
}

export function listCustomers(req, res) {
  const q = String(req.query.q || "").trim().toLowerCase();
  const db = store.read();
  const customers = db.users.filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)).map((u) => ({
    ...sanitizeUser(u),
    bookingCount: db.bookings.filter((b) => b.userId === u.id).length,
    confirmedSpend: db.bookings.filter((b) => b.userId === u.id && b.status === "CONFIRMED").reduce((s, b) => s + b.pricing.grandTotal, 0)
  }));
  res.json({ success: true, data: customers });
}

export async function toggleCustomerActive(req, res) {
  const targetId = String(req.params.id);
  const result = await store.mutate((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return null;
    if (target.id === req.user.id) return { self: true };
    target.active = !target.active;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    db.auditLogs.unshift(
      recordAudit(req.user, target.active ? "ACTIVATE_USER" : "DEACTIVATE_USER", "USER", target.id, target.email)
    );
    return sanitizeUser(target);
  });
  if (!result) {
    res.status(404).json({ success: false, message: "Customer not found." });
    return;
  }
  if ("self" in result) {
    res.status(400).json({ success: false, message: "You cannot deactivate your own admin account." });
    return;
  }
  res.json({ success: true, data: result });
}

const createStaffSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(""),
  password: z.string().min(8).max(100)
});

export async function createStaff(req, res) {
  const parsed = createStaffSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid staff details." });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);
  const created = await store.mutate((db) => {
    if (db.users.some((u) => u.email === email)) return null;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const user = {
      id: `usr_staff_${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name.trim(),
      email,
      phone: parsed.data.phone,
      passwordHash,
      role: "TICKET_STAFF",
      active: true,
      city: "Hyderabad",
      preferredLanguage: "en",
      createdAt: now,
      updatedAt: now
    };
    db.users.push(user);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_STAFF", "USER", user.id, user.email));
    return sanitizeUser(user);
  });
  if (!created) {
    res.status(409).json({ success: false, message: "An account with this email already exists." });
    return;
  }
  res.status(201).json({ success: true, data: created });
}

export function listBookings(req, res) {
  const q = String(req.query.q || "").trim().toLowerCase();
  const status = String(req.query.status || "").trim().toUpperCase();
  const db = store.read();
  const movieMap = new Map(db.movies.map((m) => [m.id, m.title]));
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t.name]));
  const showMap = new Map(db.shows.map((s) => [s.id, s]));
  const userMap = new Map(db.users.map((u) => [u.id, u]));
  const rows = [...db.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => {
    const show = showMap.get(b.showId);
    const user = userMap.get(b.userId);
    const payment = db.payments.find((p) => p.bookingId === b.id);
    return {
      ...b,
      movieTitle: movieMap.get(b.movieId) || "",
      theatreName: theatreMap.get(b.theatreId) || "",
      showDate: show?.date || "",
      showTime: show?.startTime || "",
      customerName: user?.name || "",
      customerEmail: user?.email || "",
      paymentStatus: payment?.status || "NONE",
      providerOrderId: payment?.providerOrderId || ""
    };
  }).filter((b) => !status || b.status === status).filter(
    (b) => !q || b.bookingRef.toLowerCase().includes(q) || b.movieTitle.toLowerCase().includes(q) || b.customerEmail.toLowerCase().includes(q)
  );
  res.json({ success: true, data: rows });
}

export function listPayments(_req, res) {
  const db = store.read();
  const bookingMap = new Map(db.bookings.map((b) => [b.id, b.bookingRef]));
  const userMap = new Map(db.users.map((u) => [u.id, u.email]));
  const data = [...db.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => ({
    ...p,
    bookingRef: bookingMap.get(p.bookingId) || "",
    customerEmail: userMap.get(p.userId) || ""
  }));
  res.json({ success: true, data });
}

export function listRefunds(_req, res) {
  const db = store.read();
  res.json({ success: true, data: [...db.refunds].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}

export function getAuditLogs(_req, res) {
  const db = store.read();
  res.json({ success: true, data: db.auditLogs.slice(0, 150) });
}

export function getScanLogs(_req, res) {
  const db = store.read();
  res.json({ success: true, data: db.scanLogs.slice(0, 100) });
}

export function exportBookingsCsv(_req, res) {
  const db = store.read();
  const movieMap = new Map(db.movies.map((m) => [m.id, m.title]));
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t.name]));
  const header = ["BookingRef", "Movie", "Theatre", "Seats", "TotalINR", "Status", "CreatedAt"].join(",");
  const lines = db.bookings.map(
    (b) => [
      b.bookingRef,
      movieMap.get(b.movieId) || "",
      theatreMap.get(b.theatreId) || "",
      b.seats.map((s) => s.seatId).join(" "),
      b.pricing.grandTotal,
      b.status,
      b.createdAt
    ].map(escapeCsvCell).join(",")
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="imovies-bookings.csv"');
  res.send([header, ...lines].join("\n"));
}

const movieSchema = z.object({
  title: z.string().min(1).max(160),
  teluguTitle: z.string().max(160).optional(),
  tagline: z.string().max(240).optional(),
  synopsis: z.string().min(5).max(2e3),
  originalLanguage: z.enum(["te", "hi", "en", "ta", "ml", "kn"]),
  genres: z.array(z.string()).min(1),
  durationMinutes: z.number().int().min(30).max(360),
  certification: z.string().min(1).max(12),
  releaseDate: z.string().min(4).max(20),
  releaseDateConfirmed: z.boolean().default(true),
  status: z.enum(["NOW_SHOWING", "COMING_SOON", "ARCHIVED"]),
  formats: z.array(z.enum(["2D", "3D", "IMAX 3D", "4DX"])).min(1),
  posterUrl: z.string().max(500).optional().default(""),
  backdropUrl: z.string().max(500).optional().default(""),
  trailerYoutubeKey: z.string().max(64).optional().default(""),
  director: z.string().max(120).optional().default(""),
  featured: z.boolean().optional().default(false)
});
const LANG_LABEL = {
  te: "Telugu",
  hi: "Hindi",
  en: "English",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada"
};

export async function createMovie(req, res) {
  const parsed = movieSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid movie fields." });
    return;
  }
  const d = parsed.data;
  if (d.posterUrl && !isSafeHttpUrl(d.posterUrl)) {
    res.status(400).json({ success: false, message: "Poster URL must use http(s) or a local asset path." });
    return;
  }
  if (d.backdropUrl && !isSafeHttpUrl(d.backdropUrl)) {
    res.status(400).json({ success: false, message: "Backdrop URL must use http(s) or a local asset path." });
    return;
  }
  const movie = await store.mutate((db) => {
    const id = `mov_${crypto.randomUUID().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const created = {
      id,
      slug: `${d.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${id.slice(-4)}`,
      title: d.title.trim(),
      teluguTitle: d.teluguTitle?.trim(),
      tagline: d.tagline?.trim(),
      synopsis: d.synopsis.trim(),
      originalLanguage: d.originalLanguage,
      languageLabel: LANG_LABEL[d.originalLanguage],
      genres: d.genres,
      durationMinutes: d.durationMinutes,
      certification: d.certification,
      releaseDate: d.releaseDate,
      releaseDateConfirmed: d.releaseDateConfirmed,
      status: d.status,
      formats: d.formats,
      rating: null,
      ratingSource: "Manual entry",
      posterUrl: d.posterUrl,
      backdropUrl: d.backdropUrl || d.posterUrl,
      trailerYoutubeKey: d.trailerYoutubeKey,
      cast: [],
      director: d.director,
      featured: d.featured,
      trending: false,
      popular: false,
      topRated: false,
      blockbuster: false,
      createdAt: now,
      updatedAt: now
    };
    db.movies.unshift(created);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_MOVIE", "MOVIE", created.id, created.title));
    return created;
  });
  emitAdminAnalyticsUpdate();
  res.status(201).json({ success: true, data: movie });
}

export async function updateMovie(req, res) {
  const id = String(req.params.id);
  const parsed = movieSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid update." });
    return;
  }
  const updated = await store.mutate((db) => {
    const movie = db.movies.find((m) => m.id === id);
    if (!movie) return null;
    Object.assign(movie, parsed.data);
    if (parsed.data.originalLanguage) {
      movie.languageLabel = LANG_LABEL[parsed.data.originalLanguage];
    }
    movie.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    db.auditLogs.unshift(recordAudit(req.user, "UPDATE_MOVIE", "MOVIE", movie.id, movie.title));
    return movie;
  });
  if (!updated) {
    res.status(404).json({ success: false, message: "Movie not found." });
    return;
  }
  res.json({ success: true, data: updated });
}

export async function deleteMovie(req, res) {
  const id = String(req.params.id);
  const out = await store.mutate((db) => {
    const movie = db.movies.find((m) => m.id === id);
    if (!movie) return { found: false };
    const hasConfirmed = db.bookings.some((b) => b.movieId === id && b.status === "CONFIRMED");
    if (hasConfirmed) {
      movie.status = "ARCHIVED";
      db.auditLogs.unshift(recordAudit(req.user, "ARCHIVE_MOVIE", "MOVIE", id, "Archived due to existing bookings"));
      return { found: true, archived: true };
    }
    db.movies = db.movies.filter((m) => m.id !== id);
    db.auditLogs.unshift(recordAudit(req.user, "DELETE_MOVIE", "MOVIE", id, movie.title));
    return { found: true, archived: false };
  });
  if (!out.found) {
    res.status(404).json({ success: false, message: "Movie not found." });
    return;
  }
  res.json({ success: true, data: out });
}

export async function syncTmdbMovies(req, res) {
  const { movies, error } = await fetchMoviesFromTmdb(["te", "hi", "en", "ta", "ml", "kn"]);
  if (error) {
    res.status(400).json({ success: false, message: error });
    return;
  }
  let synced = 0;
  await store.mutate((db) => {
    for (const m of movies) {
      const idx = db.movies.findIndex((existing) => existing.tmdbId && existing.tmdbId === m.tmdbId);
      if (idx >= 0) db.movies[idx] = { ...db.movies[idx], ...m, id: db.movies[idx].id };
      else db.movies.unshift(m);
      synced++;
    }
    db.settings.tmdbLastSyncAt = (/* @__PURE__ */ new Date()).toISOString();
    db.auditLogs.unshift(recordAudit(req.user, "TMDB_SYNC", "MOVIE", "batch", `Synced ${synced} TMDB titles`));
  });
  res.json({ success: true, data: { synced } });
}

const theatreSchema = z.object({
  name: z.string().min(2).max(160),
  address: z.string().min(3).max(240),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().min(4).max(12),
  facilities: z.array(z.string()).default([]),
  contactPhone: z.string().max(30).default("")
});

export async function createTheatre(req, res) {
  const parsed = theatreSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid theatre fields." });
    return;
  }
  const theatre = await store.mutate((db) => {
    const created = {
      id: `th_${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      coordinates: { lat: 17.385, lng: 78.4867 },
      active: true,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.theatres.push(created);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_THEATRE", "THEATRE", created.id, created.name));
    return created;
  });
  res.status(201).json({ success: true, data: theatre });
}

const screenSchema = z.object({
  theatreId: z.string().min(1),
  name: z.string().min(2).max(120),
  screenNumber: z.number().int().min(1).max(30),
  rows: z.number().int().min(5).max(14),
  columns: z.number().int().min(6).max(16),
  layoutPreset: z.enum(["DIAMOND", "RECTANGULAR"]),
  categories: z.object({
    REGULAR: z.number().min(50),
    EXECUTIVE: z.number().min(50),
    PREMIUM: z.number().min(50),
    RECLINER: z.number().min(50)
  }),
  cleaningBufferMinutes: z.number().int().min(5).max(60).default(20)
});

export async function createScreen(req, res) {
  const parsed = screenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid screen fields." });
    return;
  }
  const result = await store.mutate((db) => {
    if (!db.theatres.some((t) => t.id === parsed.data.theatreId)) return null;
    const screen = {
      id: `scr_${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      seats: generateSeatsForScreen(parsed.data.layoutPreset, parsed.data.rows, parsed.data.columns),
      active: true
    };
    db.screens.push(screen);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_SCREEN", "SCREEN", screen.id, screen.name));
    return screen;
  });
  if (!result) {
    res.status(404).json({ success: false, message: "Theatre not found." });
    return;
  }
  res.status(201).json({ success: true, data: result });
}

const showSchema = z.object({
  movieId: z.string().min(1),
  theatreId: z.string().min(1),
  screenId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  language: z.string().min(2).max(40),
  format: z.enum(["2D", "3D", "IMAX 3D", "4DX"])
});

export async function createShow(req, res) {
  const parsed = showSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid show fields." });
    return;
  }
  const outcome = await store.mutate((db) => {
    const movie = db.movies.find((m) => m.id === parsed.data.movieId);
    const screen = db.screens.find((s) => s.id === parsed.data.screenId && s.theatreId === parsed.data.theatreId);
    if (!movie || !screen) return { error: "Movie or screen not found for the selected theatre." };
    const endTime = minutesToTime(timeToMinutes(parsed.data.startTime) + movie.durationMinutes);
    const conflict = db.shows.find(
      (existing) => existing.active && !existing.cancelled && existing.screenId === screen.id && existing.date === parsed.data.date && showsOverlap(
        parsed.data.startTime,
        endTime,
        existing.startTime,
        existing.endTime,
        screen.cleaningBufferMinutes
      )
    );
    if (conflict) {
      return {
        error: `Overlaps with existing show (${conflict.startTime}–${conflict.endTime}) including ${screen.cleaningBufferMinutes}m cleaning buffer.`
      };
    }
    const show = {
      id: `show_${crypto.randomUUID().slice(0, 8)}`,
      movieId: movie.id,
      theatreId: screen.theatreId,
      screenId: screen.id,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime,
      language: parsed.data.language,
      format: parsed.data.format,
      pricing: { ...screen.categories },
      active: true,
      cancelled: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.shows.push(show);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_SHOW", "SHOW", show.id, `${movie.title} ${show.date} ${show.startTime}`));
    return { show };
  });
  if ("error" in outcome) {
    res.status(409).json({ success: false, message: outcome.error });
    return;
  }
  res.status(201).json({ success: true, data: outcome.show });
}

export async function cancelShow(req, res) {
  const showId = String(req.params.id);
  const outcome = await store.mutate((db) => {
    const show = db.shows.find((s) => s.id === showId);
    if (!show) return null;
    show.cancelled = true;
    show.active = false;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    let refundedCount = 0;
    for (const booking of db.bookings) {
      if (booking.showId === showId && booking.status === "CONFIRMED") {
        booking.status = "REFUNDED";
        booking.cancelledAt = now;
        booking.cancellationReason = "Show cancelled by theatre management";
        booking.updatedAt = now;
        const payment = db.payments.find((p) => p.bookingId === booking.id);
        if (payment) {
          payment.status = "REFUNDED";
          payment.updatedAt = now;
          db.refunds.push({
            id: `ref_${crypto.randomUUID().slice(0, 8)}`,
            bookingId: booking.id,
            paymentId: payment.id,
            userId: booking.userId,
            amount: payment.amount,
            cancellationFee: 0,
            reason: "Show cancelled by management — full automatic refund",
            status: "COMPLETED",
            providerRefundRef: `rfnd_${crypto.randomBytes(6).toString("hex")}`,
            createdAt: now,
            completedAt: now
          });
        }
        const ticket = db.tickets.find((t) => t.bookingId === booking.id);
        if (ticket) ticket.status = "REFUNDED";
        const notice = {
          id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
          userId: booking.userId,
          type: "REFUND",
          title: "Show cancelled — full refund issued",
          message: `Booking ${booking.bookingRef} has been refunded in full because the show was cancelled.`,
          read: false,
          link: "/dashboard",
          createdAt: now
        };
        db.notifications.unshift(notice);
        emitUserNotification(booking.userId, { notification: notice });
        refundedCount++;
      }
    }
    db.seatLocks = db.seatLocks.filter((l) => l.showId !== showId);
    db.auditLogs.unshift(recordAudit(req.user, "CANCEL_SHOW", "SHOW", showId, `Refunded ${refundedCount} bookings`));
    return { refundedCount };
  });
  if (!outcome) {
    res.status(404).json({ success: false, message: "Show not found." });
    return;
  }
  emitSeatUpdate(showId, { reason: "show-cancelled" });
  emitAdminAnalyticsUpdate();
  res.json({ success: true, data: outcome });
}

const couponSchema = z.object({
  code: z.string().min(3).max(24).transform((s) => s.trim().toUpperCase()),
  description: z.string().min(3).max(200),
  discountType: z.enum(["FLAT", "PERCENT"]),
  value: z.number().positive(),
  maxDiscount: z.number().positive(),
  minAmount: z.number().min(0),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalLimit: z.number().int().min(1),
  perUserLimit: z.number().int().min(1)
});

export async function createCoupon(req, res) {
  const parsed = couponSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid coupon fields." });
    return;
  }
  const coupon = await store.mutate((db) => {
    if (db.coupons.some((c) => c.code === parsed.data.code)) return null;
    const created = {
      id: `cpn_${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      usedCount: 0,
      applicableMovieIds: [],
      applicableTheatreIds: [],
      active: true,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.coupons.unshift(created);
    db.auditLogs.unshift(recordAudit(req.user, "CREATE_COUPON", "COUPON", created.id, created.code));
    return created;
  });
  if (!coupon) {
    res.status(409).json({ success: false, message: "Coupon code already exists." });
    return;
  }
  res.status(201).json({ success: true, data: coupon });
}

export function getSettings(_req, res) {
  const { adminPasswordHash: _hidden, ...safeSettings } = store.read().settings;
  res.json({ success: true, data: safeSettings });
}

const settingsSchema = z.object({
  seatLockMinutes: z.number().int().min(2).max(15).optional(),
  cancellationCutoffMinutes: z.number().int().min(15).max(1440).optional(),
  cancellationFeePercent: z.number().min(0).max(50).optional(),
  convenienceFeePerTicket: z.number().min(0).max(200).optional(),
  taxPercent: z.number().min(0).max(30).optional(),
  maxSeatsPerBooking: z.number().int().min(1).max(12).optional()
});

export async function updateSettings(req, res) {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid settings values." });
    return;
  }
  const updated = await store.mutate((db) => {
    Object.assign(db.settings, parsed.data);
    db.auditLogs.unshift(recordAudit(req.user, "UPDATE_SETTINGS", "SETTINGS", "global", JSON.stringify(parsed.data)));
    const { adminPasswordHash: _hidden, ...safe } = db.settings;
    return safe;
  });
  res.json({ success: true, data: updated });
}
