import { useCallback, useEffect, useState } from "react";
import { Bell, CreditCard, Download, Heart, Ticket, User as UserIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { MovieCard } from "../../components/movie/MovieCard";
function DashboardPage() {
  const { user, notifications, refreshUser, markAllNotificationsRead } = useAuth();
  const [tab, setTab] = useState("bookings");
  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [payments, setPayments] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [message, setMessage] = useState("");
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const loadAll = useCallback(async () => {
    const [b, t, p, f] = await Promise.all([
      api.get("/bookings/my").catch(() => []),
      api.get("/tickets/my").catch(() => []),
      api.get("/payments/my").catch(() => []),
      api.get("/favourites").catch(() => [])
    ]);
    setBookings(b || []);
    setTickets(t || []);
    setPayments(p || []);
    setFavourites(f || []);
  }, []);
  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      void loadAll();
    }
  }, [user, loadAll]);
  const handleCancel = async (bookingId) => {
    setMessage("");
    try {
      const res = await api.post(
        `/bookings/${bookingId}/cancel`,
        { reason: "Cancelled by customer" }
      );
      setMessage(`Cancelled. Refund of ₹${res.refund.amount} completed (Ref: ${res.refund.providerRefundRef}).`);
      void loadAll();
    } catch (err) {
      setMessage(err.message);
    }
  };
  if (!user) {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-2xl text-white">Sign in to view your dashboard</h1>
        <Link to="/login?next=/dashboard" className="btn-brand inline-block mt-5 px-6 py-2.5 rounded-lg text-sm font-semibold">
          Sign In
        </Link>
      </div>;
  }
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 max-w-[1440px] mx-auto px-4 md:px-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display font-bold text-3xl text-white">Hello, {user.name}</h1>
          <p className="text-sm text-white/55 mt-1">{user.email} · {user.city}</p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
    { id: "bookings", label: "Bookings", icon: Ticket },
    { id: "tickets", label: "QR Tickets", icon: Ticket },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "favourites", label: "Favourites", icon: Heart },
    { id: "notifications", label: "Notices", icon: Bell },
    { id: "profile", label: "Profile", icon: UserIcon }
  ].map(({ id, label, icon: Icon }) => <button
    key={id}
    type="button"
    onClick={() => setTab(id)}
    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${tab === id ? "bg-[#FF1A1A] text-white" : "bg-[#111115] border border-white/10 text-white/70 hover:text-white"}`}
  >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>)}
        </div>
      </div>

      {message && <div className="mb-6 px-4 py-3 rounded-lg bg-[#111115] border border-[#FF1A1A]/50 text-xs text-white">
          {message}
        </div>}

      {tab === "bookings" && <div className="space-y-4">
          {bookings.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-10 text-center">
              <p className="text-white font-display font-semibold">No bookings yet</p>
              <Link to="/movies" className="btn-brand inline-block mt-4 px-5 py-2 rounded-lg text-xs font-semibold">
                Browse Movies
              </Link>
            </div> : bookings.map((b) => <div key={b.id} className="rounded-xl bg-[#111115] border border-white/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-xs text-white/50">{b.bookingRef} · {b.status}</p>
                  <h3 className="font-display font-bold text-lg text-white mt-0.5">{b.movie?.title || "Movie"}</h3>
                  <p className="text-xs text-white/65 mt-0.5">
                    {b.theatre?.name} · {b.show?.date} {b.show?.startTime} · Seats {b.seats.map((s) => s.seatId).join(", ")}
                  </p>
                  {b.refund && <p className="text-xs text-[#FF1A1A] mt-1 font-mono-tabular">
                      Refunded ₹{b.refund.amount} (Fee ₹{b.refund.cancellationFee}) · {b.refund.providerRefundRef}
                    </p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular font-bold text-white text-lg">₹{b.pricing.grandTotal}</span>
                  {b.ticketId && b.status === "CONFIRMED" && <Link to={`/tickets/${b.ticketId}`} className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold">
                      View QR
                    </Link>}
                  {b.status === "CONFIRMED" && b.cancellation?.eligible && <button
    type="button"
    onClick={() => void handleCancel(b.id)}
    className="px-3.5 py-2 rounded-lg border border-white/20 text-xs text-white/80 hover:border-[#FF1A1A]"
  >
                      Cancel (₹{b.cancellation.refundAmount})
                    </button>}
                </div>
              </div>)}
        </div>}

      {tab === "tickets" && <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tickets.length === 0 ? <div className="col-span-full rounded-xl bg-[#111115] border border-white/10 p-10 text-center text-white/60">
              Your confirmed QR tickets will appear here.
            </div> : tickets.map((t) => <div key={t.id} className="rounded-xl bg-[#111115] border border-white/10 p-5 space-y-4">
                <div className="flex justify-between text-xs">
                  <span className="font-mono-tabular text-white/55">{t.bookingRef}</span>
                  <span className="font-semibold text-[#FF1A1A]">{t.status}</span>
                </div>
                <div>
                  <h3 className="font-display font-bold text-white text-lg">{t.movie?.title}</h3>
                  <p className="text-xs text-white/60">{t.theatre?.name} · {t.show?.date} {t.show?.startTime}</p>
                  <p className="text-xs text-white/80 font-mono-tabular mt-1">Seats: {t.seats.join(", ")}</p>
                </div>
                <div className="flex justify-center py-2">
                  <img src={t.qrDataUrl} alt={t.bookingRef} className="w-36 h-36 bg-white p-2 rounded-lg" />
                </div>
                <button
    type="button"
    onClick={() => void api.download(`/tickets/${t.id}/pdf`, `IMOVIES-${t.bookingRef}.pdf`)}
    className="w-full py-2.5 rounded-lg border border-white/15 text-xs font-semibold text-white hover:border-[#FF1A1A] inline-flex items-center justify-center gap-1.5"
  >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
              </div>)}
        </div>}

      {tab === "payments" && <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-white/50">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {payments.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-white/50">No payment history yet.</td></tr> : payments.map((p) => <tr key={p.id}>
                    <td className="px-4 py-3 font-mono-tabular text-white/80">{p.providerOrderId}</td>
                    <td className="px-4 py-3 font-mono-tabular">{p.bookingRef}</td>
                    <td className="px-4 py-3 text-white/65">{p.method || p.provider}</td>
                    <td className="px-4 py-3 font-semibold text-white">{p.status}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">₹{p.amount}</td>
                  </tr>)}
            </tbody>
          </table>
        </div>}

      {tab === "favourites" && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {favourites.length === 0 ? <div className="col-span-full rounded-xl bg-[#111115] border border-white/10 p-10 text-center text-white/60">
              No saved favourites yet.
            </div> : favourites.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>}

      {tab === "notifications" && <div className="rounded-xl bg-[#111115] border border-white/10 divide-y divide-white/5">
          <div className="px-5 py-3 flex items-center justify-between">
            <span className="font-display font-semibold text-sm text-white">Recent Alerts</span>
            <button type="button" onClick={() => void markAllNotificationsRead()} className="text-xs text-[#FF1A1A] hover:underline">
              Mark all read
            </button>
          </div>
          {notifications.length === 0 ? <p className="p-8 text-center text-xs text-white/50">No notifications yet.</p> : notifications.map((n) => <div key={n.id} className={`px-5 py-4 ${n.read ? "opacity-65" : ""}`}>
                <p className="text-sm font-semibold text-white">{n.title}</p>
                <p className="text-xs text-white/60 mt-1">{n.message}</p>
              </div>)}
        </div>}

      {tab === "profile" && <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
    onSubmit={async (e) => {
      e.preventDefault();
      await api.patch("/auth/profile", { name, phone });
      await refreshUser();
      setMessage("Profile updated.");
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-6 space-y-4"
  >
            <h3 className="font-display font-bold text-white">Account Details</h3>
            <div>
              <label className="block text-xs text-white/65 mb-1">Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs text-white/65 mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-sm text-white" />
            </div>
            <button type="submit" className="btn-brand px-5 py-2.5 rounded-lg text-xs font-semibold">Save Profile</button>
          </form>

          <form
    onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api.post("/auth/change-password", { currentPassword, newPassword });
        setCurrentPassword("");
        setNewPassword("");
        setMessage("Password updated successfully.");
      } catch (err) {
        setMessage(err.message);
      }
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-6 space-y-4"
  >
            <h3 className="font-display font-bold text-white">Change Password</h3>
            <div>
              <label className="block text-xs text-white/65 mb-1">Current Password</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs text-white/65 mb-1">New Password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-sm text-white" />
            </div>
            <button type="submit" className="btn-brand px-5 py-2.5 rounded-lg text-xs font-semibold">Update Password</button>
          </form>
        </div>}
    </div>;
}
export {
  DashboardPage
};
