import { Router } from "express";
import {
  cancelShow,
  createCoupon,
  createMovie,
  createScreen,
  createShow,
  createStaff,
  createTheatre,
  deleteMovie,
  exportBookingsCsv,
  getAnalytics,
  getAuditLogs,
  getScanLogs,
  getSettings,
  listBookings,
  listCustomers,
  listPayments,
  listRefunds,
  syncTmdbMovies,
  toggleCustomerActive,
  updateMovie,
  updateSettings
} from "../controllers/adminController.js";
import { authenticateUser, requireAdmin, requireTicketStaff } from "../middleware/auth.js";

export const adminRouter = Router();

adminRouter.get("/analytics", authenticateUser, requireAdmin, getAnalytics);

// Customers & staff
adminRouter.get("/customers", authenticateUser, requireAdmin, listCustomers);
adminRouter.patch("/customers/:id/toggle-active", authenticateUser, requireAdmin, toggleCustomerActive);
adminRouter.post("/staff", authenticateUser, requireAdmin, createStaff);

// Bookings, payments, refunds, logs & CSV export
adminRouter.get("/bookings", authenticateUser, requireAdmin, listBookings);
adminRouter.get("/payments", authenticateUser, requireAdmin, listPayments);
adminRouter.get("/refunds", authenticateUser, requireAdmin, listRefunds);
adminRouter.get("/audit-logs", authenticateUser, requireAdmin, getAuditLogs);
adminRouter.get("/scan-logs", authenticateUser, requireTicketStaff, getScanLogs);
adminRouter.get("/export/bookings.csv", authenticateUser, requireAdmin, exportBookingsCsv);

// Movies
adminRouter.post("/movies", authenticateUser, requireAdmin, createMovie);
adminRouter.patch("/movies/:id", authenticateUser, requireAdmin, updateMovie);
adminRouter.delete("/movies/:id", authenticateUser, requireAdmin, deleteMovie);
adminRouter.post("/movies/tmdb-sync", authenticateUser, requireAdmin, syncTmdbMovies);

// Theatres, screens & shows
adminRouter.post("/theatres", authenticateUser, requireAdmin, createTheatre);
adminRouter.post("/screens", authenticateUser, requireAdmin, createScreen);
adminRouter.post("/shows", authenticateUser, requireAdmin, createShow);
adminRouter.post("/shows/:id/cancel", authenticateUser, requireAdmin, cancelShow);

// Coupons & settings
adminRouter.post("/coupons", authenticateUser, requireAdmin, createCoupon);
adminRouter.get("/settings", authenticateUser, requireAdmin, getSettings);
adminRouter.patch("/settings", authenticateUser, requireAdmin, updateSettings);
