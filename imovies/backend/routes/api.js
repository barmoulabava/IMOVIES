import { Router } from "express";
import { hasRazorpayKeys, hasTmdbKey } from "../config/env.js";
import {
  adminLogin,
  adminSetup,
  changePassword,
  forgotPassword,
  getAdminStatus,
  getMe,
  login,
  logout,
  refresh,
  register,
  updateProfile
} from "../controllers/authController.js";
import {
  applyCoupon,
  cancelBooking,
  createPaymentOrder,
  downloadTicketPdf,
  getMyBookings,
  getMyPayments,
  getMyTickets,
  getTicketById,
  handlePaymentWebhook,
  lockSeats,
  releaseBooking,
  verifyPayment,
  verifyTicketQr
} from "../controllers/bookingController.js";
import {
  getCoupons,
  getFavourites,
  getFeaturedMovies,
  getMovieByIdOrSlug,
  getNotifications,
  getRecommendations,
  getTmdbCatalog,
  getTmdbMovieDetail,
  getTmdbTelugu,
  listMovies,
  markAllNotificationsRead,
  markNotificationRead,
  searchTmdb,
  toggleFavourite
} from "../controllers/movieController.js";
import {
  geocode,
  getNearbyCinemas,
  getShowSeatmap,
  listCities,
  listShows,
  listTheatres,
  searchCities
} from "../controllers/theatreController.js";
import { store } from "../config/store.js";
import {
  authenticateUser,
  optionalAuth,
  requireTicketStaff,
  verifyCookieOrigin
} from "../middleware/auth.js";
import { adminRouter } from "./adminRoutes.js";

export const apiRouter = Router();

// Health & capabilities
apiRouter.get("/health", (_req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      mongoConnected: store.isMongoConnected(),
      tmdbConfigured: hasTmdbKey(),
      razorpayMode: hasRazorpayKeys() ? "live_test" : "simulated_test",
      seatLockMinutes: store.read().settings.seatLockMinutes
    }
  });
});

// ======================== AUTH ========================
apiRouter.post("/auth/register", register);
apiRouter.post("/auth/login", login);
apiRouter.get("/auth/admin-status", getAdminStatus);
apiRouter.post("/auth/admin-setup", adminSetup);
apiRouter.post("/auth/admin-login", adminLogin);
apiRouter.post("/auth/refresh", verifyCookieOrigin, refresh);
apiRouter.post("/auth/logout", verifyCookieOrigin, logout);
apiRouter.get("/auth/me", authenticateUser, getMe);
apiRouter.patch("/auth/profile", authenticateUser, updateProfile);
apiRouter.post("/auth/change-password", authenticateUser, changePassword);
apiRouter.post("/auth/forgot-password", forgotPassword);

// ======================== MOVIES & RECOMMENDATIONS ========================
apiRouter.get("/movies", listMovies);
apiRouter.get("/movies/featured", getFeaturedMovies);
apiRouter.get("/recommendations", optionalAuth, getRecommendations);
apiRouter.get("/movies/:idOrSlug", optionalAuth, getMovieByIdOrSlug);

// ======================== LIVE TMDB PROXY ========================
apiRouter.get("/tmdb/catalog", getTmdbCatalog);
apiRouter.get("/tmdb/search", searchTmdb);
apiRouter.get("/tmdb/telugu", getTmdbTelugu);
apiRouter.get("/tmdb/movie/:tmdbId", getTmdbMovieDetail);

// ======================== THEATRES, CITIES & SHOWS ========================
apiRouter.get("/theatres/india-cities", searchCities);
apiRouter.get("/theatres/geocode", geocode);
apiRouter.get("/theatres/nearby", getNearbyCinemas);
apiRouter.get("/theatres", listTheatres);
apiRouter.get("/cities", listCities);
apiRouter.get("/shows", listShows);
apiRouter.get("/shows/:id/seatmap", optionalAuth, getShowSeatmap);

// ======================== BOOKINGS ========================
apiRouter.post("/bookings/lock", authenticateUser, lockSeats);
apiRouter.post("/bookings/:id/apply-coupon", authenticateUser, applyCoupon);
apiRouter.post("/bookings/:id/release", authenticateUser, releaseBooking);
apiRouter.get("/bookings/my", authenticateUser, getMyBookings);
apiRouter.post("/bookings/:id/cancel", authenticateUser, cancelBooking);

// ======================== PAYMENTS ========================
apiRouter.post("/payments/create-order", authenticateUser, createPaymentOrder);
apiRouter.post("/payments/verify", authenticateUser, verifyPayment);
apiRouter.post("/payments/webhook", handlePaymentWebhook);
apiRouter.get("/payments/my", authenticateUser, getMyPayments);

// ======================== TICKETS & QR CHECK-IN ========================
apiRouter.get("/tickets/my", authenticateUser, getMyTickets);
apiRouter.get("/tickets/:id", authenticateUser, getTicketById);
apiRouter.get("/tickets/:id/pdf", authenticateUser, downloadTicketPdf);
apiRouter.post("/tickets/verify", authenticateUser, requireTicketStaff, verifyTicketQr);

// ======================== COUPONS, FAVOURITES & NOTIFICATIONS ========================
apiRouter.get("/coupons", getCoupons);
apiRouter.get("/favourites", authenticateUser, getFavourites);
apiRouter.post("/favourites/toggle", authenticateUser, toggleFavourite);
apiRouter.get("/notifications", authenticateUser, getNotifications);
apiRouter.post("/notifications/:id/read", authenticateUser, markNotificationRead);
apiRouter.post("/notifications/read-all", authenticateUser, markAllNotificationsRead);

// Mount admin routes
apiRouter.use("/admin", adminRouter);
