import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Navbar } from "./layouts/Navbar";
import { Footer } from "./layouts/Footer";
import { CurtainTransition } from "./components/common/CurtainTransition";
import { useScrollToTop } from "./hooks/useScrollToTop";
import { HomePage } from "./pages/client/HomePage";
import { MoviesPage } from "./pages/client/MoviesPage";
import { TeluguMoviesPage } from "./pages/client/TeluguMoviesPage";
import { MovieDetailPage } from "./pages/client/MovieDetailPage";
import { TheatresPage } from "./pages/client/TheatresPage";
import { OffersPage } from "./pages/client/OffersPage";
import { BookingPage } from "./pages/client/BookingPage";
import { DashboardPage } from "./pages/client/DashboardPage";
import { TicketViewPage } from "./pages/client/TicketViewPage";
import { InfoPage, NotFoundPage } from "./pages/client/InfoPages";
import { AdminLoginPage, LoginPage, RegisterPage } from "./pages/auth/AuthPages";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { VerificationPage } from "./pages/admin/VerificationPage";
function AppShell() {
  const location = useLocation();
  useScrollToTop();
  const isAdminArea = location.pathname.startsWith("/admin/dashboard");
  return <div className="min-h-screen flex flex-col bg-[#050505] text-white relative">
      {!isAdminArea && <div className="film-grain" aria-hidden="true" />}
      {!isAdminArea && <CurtainTransition routeKey={location.pathname} />}
      {!isAdminArea && <Navbar />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/telugu-movies" element={<TeluguMoviesPage />} />
          <Route path="/upcoming" element={<MoviesPage defaultStatus="COMING_SOON" />} />
          <Route path="/movies/:idOrSlug" element={<MovieDetailPage />} />
          <Route path="/theatres" element={<TheatresPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/book/:showId" element={<BookingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tickets/:id" element={<TicketViewPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/verification" element={<VerificationPage />} />
          <Route
    path="/about"
    element={<InfoPage
      title="About IMOVIES"
      subtitle="Next-generation 3D cinema discovery & ticketing"
      paragraphs={[
        "IMOVIES combines real-time auditorium seat locking, dedicated Telugu cinema curation, interactive 2D/3D hall previews, and cryptographically signed QR digital passes.",
        "Built with Express, Socket.IO real-time synchronization, Three.js WebGL auditoriums, and MongoDB-ready schemas for cinemas across India."
      ]}
    />}
  />
          <Route
    path="/support"
    element={<InfoPage
      title="Support & Help"
      subtitle="Assistance with bookings, refunds, and QR tickets"
      paragraphs={[
        "Need help with a booking or refund? Open My Bookings in your dashboard to check cancellation eligibility, download PDF tickets, or review payment references.",
        "For theatre gate issues, present your booking reference (IMV-XXXXXXX) to authorized ticket staff."
      ]}
    />}
  />
          <Route
    path="/terms"
    element={<InfoPage
      title="Terms of Service"
      subtitle="Ticket usage and seat-locking policy"
      paragraphs={[
        "Seats locked during checkout are held atomically for 5 minutes (or the currently configured timeout). If payment does not complete before expiry, seats are automatically released to other guests.",
        "Each digital QR ticket is valid for single-use entry at the specified theatre, screen, date, and showtime."
      ]}
    />}
  />
          <Route
    path="/privacy"
    element={<InfoPage
      title="Privacy Policy"
      subtitle="Account and payment security"
      paragraphs={[
        "Passwords are salted and hashed with bcrypt. Access tokens remain strictly in memory while refresh sessions use HTTP-only secure cookies.",
        "All pricing, coupon discounts, and payment signatures are validated strictly on the server."
      ]}
    />}
  />
          <Route
    path="/refund-policy"
    element={<InfoPage
      title="Cancellation & Refund Policy"
      subtitle="Transparent server-calculated refunds"
      paragraphs={[
        "Confirmed bookings can be cancelled up to 120 minutes before showtime (configurable by admin). A 15% cancellation fee applies to the ticket subtotal after discounts.",
        "If a payment arrives after your seat lock expired and those seats were sold, or if management cancels a show, a full automatic refund is issued."
      ]}
    />}
  />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
      {!isAdminArea && <Footer />}
    </div>;
}
function App() {
  return <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>;
}
export {
  App as default
};
