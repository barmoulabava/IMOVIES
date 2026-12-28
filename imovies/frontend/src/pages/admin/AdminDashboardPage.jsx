import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Calendar,
  CreditCard,
  Download,
  Film,
  LogOut,
  MapPin,
  QrCode,
  RefreshCw,
  ScrollText,
  Settings as SettingsIcon,
  Tag,
  Ticket,
  Trash2,
  Users
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { BrandLogo } from "../../components/common/BrandLogo";
function AdminDashboardPage() {
  const { user, logout, socket } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");
  const [analytics, setAnalytics] = useState(null);
  const [movies, setMovies] = useState([]);
  const [theatres, setTheatres] = useState([]);
  const [shows, setShows] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [settings, setSettings] = useState({});
  const [notice, setNotice] = useState("");
  const [newMovie, setNewMovie] = useState({
    title: "",
    teluguTitle: "",
    synopsis: "",
    originalLanguage: "te",
    genres: "Action, Drama",
    durationMinutes: 150,
    certification: "UA 16+",
    releaseDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    status: "NOW_SHOWING",
    director: ""
  });
  const [newTheatre, setNewTheatre] = useState({
    name: "",
    address: "",
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500033",
    facilities: "Dolby Atmos, 4K Laser"
  });
  const [newShow, setNewShow] = useState({
    movieId: "",
    theatreId: "",
    screenId: "",
    date: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    startTime: "18:30",
    language: "Telugu",
    format: "2D"
  });
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    description: "",
    discountType: "FLAT",
    value: 100,
    maxDiscount: 100,
    minAmount: 350,
    validFrom: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    validUntil: "2027-03-31",
    totalLimit: 200,
    perUserLimit: 2
  });
  const [newStaff, setNewStaff] = useState({ name: "", email: "", password: "" });
  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    try {
      const [an, mv, th, sh, bk, cu, py, cp, au, st] = await Promise.all([
        api.get("/admin/analytics"),
        api.get("/movies"),
        api.get("/theatres"),
        api.get("/shows"),
        api.get("/admin/bookings"),
        api.get("/admin/customers"),
        api.get("/admin/payments"),
        api.get("/coupons"),
        api.get("/admin/audit-logs"),
        api.get("/admin/settings")
      ]);
      setAnalytics(an);
      setMovies(mv || []);
      setTheatres(th || []);
      setShows(sh || []);
      setBookings(bk || []);
      setCustomers(cu || []);
      setPayments(py || []);
      setCoupons(cp || []);
      setAuditLogs(au || []);
      setSettings(st || {});
      if (mv?.length && !newShow.movieId) {
        setNewShow((prev) => ({ ...prev, movieId: mv[0].id }));
      }
      if (th?.length && !newShow.theatreId) {
        setNewShow((prev) => ({
          ...prev,
          theatreId: th[0].id,
          screenId: th[0].screens?.[0]?.id || ""
        }));
      }
    } catch (err) {
      setNotice(err.message);
    }
  }, [user, newShow.movieId, newShow.theatreId]);
  useEffect(() => {
    void loadData();
  }, [loadData]);
  useEffect(() => {
    if (!socket) return;
    const h = () => void loadData();
    socket.on("admin:analytics-updated", h);
    return () => {
      socket.off("admin:analytics-updated", h);
    };
  }, [socket, loadData]);
  if (!user) {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-2xl text-white">Admin sign in required</h1>
        <Link to="/admin/login" className="btn-brand inline-block mt-5 px-6 py-2.5 rounded-lg text-sm font-semibold">
          Open Admin Login
        </Link>
      </div>;
  }
  if (user.role === "TICKET_STAFF") {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4 space-y-4">
        <h1 className="font-display font-bold text-2xl text-white">Ticket Staff Portal</h1>
        <p className="text-sm text-white/60">Use the scanner console to validate guest QR passes.</p>
        <Link to="/admin/verification" className="btn-brand inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold">
          <QrCode className="w-4 h-4" /> Open Verification Scanner
        </Link>
      </div>;
  }
  if (user.role !== "ADMIN") {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-2xl text-white">Administrator access only</h1>
        <Link to="/dashboard" className="btn-brand inline-block mt-5 px-6 py-2.5 rounded-lg text-sm font-semibold">
          Go to Customer Dashboard
        </Link>
      </div>;
  }
  const sidebarItems = [
    { id: "overview", label: "Dashboard", icon: BarChart3 },
    { id: "movies", label: "Movies", icon: Film },
    { id: "theatres", label: "Theatres & Screens", icon: MapPin },
    { id: "shows", label: "Shows", icon: Calendar },
    { id: "bookings", label: "Bookings", icon: Ticket },
    { id: "customers", label: "Customers & Staff", icon: Users },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "coupons", label: "Offers & Coupons", icon: Tag },
    { id: "audit", label: "Audit Logs", icon: ScrollText },
    { id: "settings", label: "Settings", icon: SettingsIcon }
  ];
  const handleAddMovie = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/movies", {
        ...newMovie,
        genres: newMovie.genres.split(",").map((g) => g.trim()).filter(Boolean),
        durationMinutes: Number(newMovie.durationMinutes),
        formats: ["2D", "3D"]
      });
      setNotice(`Added "${newMovie.title}".`);
      setNewMovie({ ...newMovie, title: "", teluguTitle: "", synopsis: "", director: "" });
      void loadData();
    } catch (err) {
      setNotice(err.message);
    }
  };
  const handleTmdbSync = async () => {
    setNotice("Syncing from TMDB…");
    try {
      const res = await api.post("/admin/movies/tmdb-sync");
      setNotice(`Synced ${res.synced} movies from TMDB.`);
      void loadData();
    } catch (err) {
      setNotice(err.message);
    }
  };
  const selectedTheatreObj = theatres.find((t) => t.id === newShow.theatreId);
  return <div className="min-h-screen bg-[#050505] flex flex-col lg:flex-row">
      {
    /* Sidebar */
  }
      <aside className="lg:w-64 bg-[#000000] border-b lg:border-b-0 lg:border-r border-white/10 p-5 flex flex-col gap-6 shrink-0">
        <div className="flex items-center justify-between lg:block">
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo size="md" />
          </Link>
          <p className="text-[11px] text-white/45 lg:mt-2">Operations Console</p>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {sidebarItems.map(({ id, label, icon: Icon }) => <button
    key={id}
    type="button"
    onClick={() => setTab(id)}
    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${tab === id ? "bg-[#FF1A1A] text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}
  >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>)}
          <Link
    to="/admin/verification"
    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-white/75 border border-white/10 hover:border-[#FF1A1A] mt-2 whitespace-nowrap"
  >
            <QrCode className="w-4 h-4 text-[#FF1A1A]" />
            QR Verification
          </Link>
        </nav>

        <button
    type="button"
    onClick={async () => {
      await logout();
      navigate("/");
    }}
    className="hidden lg:flex mt-auto items-center gap-2 px-3 py-2 text-xs text-white/55 hover:text-white"
  >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </aside>

      {
    /* Main Content */
  }
      <main className="flex-1 p-5 md:p-8 overflow-x-hidden space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display font-bold text-2xl text-white">
              {sidebarItems.find((s) => s.id === tab)?.label}
            </h1>
            <p className="text-xs text-white/50 mt-0.5">
              Signed in as {user.email}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
    type="button"
    onClick={() => void api.download("/admin/export/bookings.csv", "imovies-bookings.csv")}
    className="px-3.5 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-[#FF1A1A] inline-flex items-center gap-1.5"
  >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
    type="button"
    onClick={() => void loadData()}
    className="p-2 rounded-lg border border-white/15 text-white/75 hover:border-[#FF1A1A]"
    aria-label="Refresh analytics"
  >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {notice && <div className="px-4 py-2.5 rounded-lg bg-[#111115] border border-[#FF1A1A]/50 text-xs text-white">
            {notice}
          </div>}

        {tab === "overview" && analytics && <div className="space-y-6">
            {
    /* Stat Grid */
  }
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
    { label: "Verified Revenue", value: `₹${(analytics.stats.verifiedRevenue || 0).toLocaleString("en-IN")}` },
    { label: "Confirmed Bookings", value: analytics.stats.confirmedBookings || 0 },
    { label: "Checked-in Tickets", value: analytics.stats.checkedInTickets || 0 },
    { label: "Customers", value: analytics.stats.customers || 0 },
    { label: "Active Movies", value: analytics.stats.movies || 0 },
    { label: "Theatres", value: analytics.stats.theatres || 0 },
    { label: "Pending Locks", value: analytics.stats.pendingBookings || 0 },
    { label: "Payments Failed", value: analytics.stats.failedPayments || 0 }
  ].map((stat) => <div key={stat.label} className="rounded-xl bg-[#111115] border border-white/10 p-4">
                  <p className="text-xs text-white/50">{stat.label}</p>
                  <p className="font-mono-tabular font-bold text-2xl text-white mt-1">{stat.value}</p>
                </div>)}
            </div>

            {
    /* Revenue & Bookings Charts */
  }
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#111115] border border-white/10 p-5">
                <h3 className="font-display font-semibold text-white text-sm mb-4">7-Day Verified Revenue (INR)</h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.charts.dailyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="date" stroke="rgba(255,255,255,0.45)" fontSize={11} />
                      <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} />
                      <Tooltip
    contentStyle={{ background: "#111115", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff" }}
  />
                      <Area type="monotone" dataKey="revenue" name="Revenue (₹)" stroke="#FF1A1A" fill="rgba(255,26,26,0.2)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl bg-[#111115] border border-white/10 p-5">
                <h3 className="font-display font-semibold text-white text-sm mb-4">7-Day Confirmed Bookings</h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.charts.dailyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="date" stroke="rgba(255,255,255,0.45)" fontSize={11} />
                      <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.45)" fontSize={11} />
                      <Tooltip
    contentStyle={{ background: "#111115", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff" }}
  />
                      <Bar dataKey="bookings" name="Bookings" fill="#C90000" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {
    /* Top Movies & Theatre Performance */
  }
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#111115] border border-white/10 p-5">
                <h3 className="font-display font-semibold text-white text-sm mb-4">Top Movies by Revenue</h3>
                <div className="h-60">
                  {analytics.charts.moviePopularity.length === 0 ? <div className="h-full flex items-center justify-center text-xs text-white/45">
                      No confirmed bookings yet — top movies chart populates as customers book tickets.
                    </div> : <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.moviePopularity}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="title" stroke="rgba(255,255,255,0.45)" fontSize={10} />
                        <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} />
                        <Tooltip contentStyle={{ background: "#111115", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff" }} />
                        <Bar dataKey="revenue" name="Revenue (₹)" fill="#FF1A1A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>}
                </div>
              </div>

              <div className="rounded-xl bg-[#111115] border border-white/10 p-5">
                <h3 className="font-display font-semibold text-white text-sm mb-4">Theatre Performance</h3>
                <div className="h-60">
                  {analytics.charts.theatrePerformance.length === 0 ? <div className="h-full flex items-center justify-center text-xs text-white/45">
                      No theatre revenue recorded yet.
                    </div> : <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.charts.theatrePerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.45)" fontSize={10} />
                        <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} />
                        <Tooltip contentStyle={{ background: "#111115", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff" }} />
                        <Bar dataKey="revenue" name="Revenue (₹)" fill="#FF1A1A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="bookings" name="Bookings" fill="#666677" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>}
                </div>
              </div>
            </div>

            {analytics.charts.paymentSplit.length > 0 && <div className="rounded-xl bg-[#111115] border border-white/10 p-5 max-w-md">
                <h3 className="font-display font-semibold text-white text-sm mb-3">Payment Status Split</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={analytics.charts.paymentSplit} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72}>
                        {analytics.charts.paymentSplit.map((entry, idx) => <Cell key={entry.name} fill={idx === 0 ? "#FF1A1A" : idx === 1 ? "#C90000" : "#444450"} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#111115", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, color: "#fff" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>}

            {
    /* Recent bookings table */
  }
            <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
              <div className="px-5 py-3.5 border-b border-white/10 font-display font-semibold text-sm text-white">
                Recent Bookings
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-white/50">
                  <tr>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Movie</th>
                    <th className="px-4 py-3">Seats</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {analytics.recentBookings.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-white/45">No bookings recorded yet.</td></tr> : analytics.recentBookings.map((b) => <tr key={b.id}>
                        <td className="px-4 py-3 font-mono-tabular text-white/85">{b.bookingRef}</td>
                        <td className="px-4 py-3 text-white/75">{b.customerName}</td>
                        <td className="px-4 py-3 text-white">{b.movieTitle}</td>
                        <td className="px-4 py-3 font-mono-tabular">{b.seatCount}</td>
                        <td className="px-4 py-3 font-semibold text-[#FF1A1A]">{b.status}</td>
                        <td className="px-4 py-3 text-right font-mono-tabular">₹{b.grandTotal}</td>
                      </tr>)}
                </tbody>
              </table>
            </div>
          </div>}

        {tab === "movies" && <div className="space-y-6">
            <div className="flex justify-end">
              <button type="button" onClick={() => void handleTmdbSync()} className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Sync from TMDB
              </button>
            </div>

            <form onSubmit={(e) => void handleAddMovie(e)} className="rounded-xl bg-[#111115] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
              <h3 className="md:col-span-3 font-display font-semibold text-white text-sm">Add Movie Manually</h3>
              <input required placeholder="Movie Title" value={newMovie.title} onChange={(e) => setNewMovie({ ...newMovie, title: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input placeholder="Telugu Title (optional)" value={newMovie.teluguTitle} onChange={(e) => setNewMovie({ ...newMovie, teluguTitle: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white font-telugu" />
              <select value={newMovie.originalLanguage} onChange={(e) => setNewMovie({ ...newMovie, originalLanguage: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                <option value="te">Telugu</option>
                <option value="hi">Hindi</option>
                <option value="en">English</option>
                <option value="ta">Tamil</option>
                <option value="ml">Malayalam</option>
                <option value="kn">Kannada</option>
              </select>
              <input required placeholder="Director" value={newMovie.director} onChange={(e) => setNewMovie({ ...newMovie, director: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input required type="number" placeholder="Duration (min)" value={newMovie.durationMinutes} onChange={(e) => setNewMovie({ ...newMovie, durationMinutes: Number(e.target.value) })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <select value={newMovie.status} onChange={(e) => setNewMovie({ ...newMovie, status: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                <option value="NOW_SHOWING">Now Showing</option>
                <option value="COMING_SOON">Coming Soon</option>
              </select>
              <textarea required placeholder="Synopsis" value={newMovie.synopsis} onChange={(e) => setNewMovie({ ...newMovie, synopsis: e.target.value })} className="md:col-span-3 px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" rows={2} />
              <button type="submit" className="btn-brand py-2 px-4 rounded-lg text-xs font-semibold md:w-fit">Add Movie</button>
            </form>

            <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-white/50">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Language</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Release</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {movies.map((m) => <tr key={m.id}>
                      <td className="px-4 py-3 font-medium text-white">{m.title}</td>
                      <td className="px-4 py-3 text-white/65">{m.languageLabel}</td>
                      <td className="px-4 py-3">{m.status}</td>
                      <td className="px-4 py-3 font-mono-tabular text-white/60">{m.releaseDate}</td>
                      <td className="px-4 py-3 text-right">
                        <button
    type="button"
    onClick={async () => {
      await api.del(`/admin/movies/${m.id}`);
      void loadData();
    }}
    className="text-white/50 hover:text-[#FF1A1A]"
    aria-label={`Delete ${m.title}`}
  >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>
          </div>}

        {tab === "theatres" && <div className="space-y-6">
            <form
    onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api.post("/admin/theatres", {
          ...newTheatre,
          facilities: newTheatre.facilities.split(",").map((s) => s.trim()).filter(Boolean)
        });
        setNotice("Theatre created.");
        setNewTheatre({ ...newTheatre, name: "", address: "" });
        void loadData();
      } catch (err) {
        setNotice(err.message);
      }
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
  >
              <h3 className="md:col-span-3 font-display font-semibold text-white text-sm">Add Theatre</h3>
              <input required placeholder="Theatre Name" value={newTheatre.name} onChange={(e) => setNewTheatre({ ...newTheatre, name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input required placeholder="Address" value={newTheatre.address} onChange={(e) => setNewTheatre({ ...newTheatre, address: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input required placeholder="City" value={newTheatre.city} onChange={(e) => setNewTheatre({ ...newTheatre, city: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <button type="submit" className="btn-brand py-2 px-4 rounded-lg text-xs font-semibold md:w-fit">Add Theatre</button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {theatres.map((t) => <div key={t.id} className="rounded-xl bg-[#111115] border border-white/10 p-5 space-y-2">
                  <h4 className="font-display font-bold text-white">{t.name}</h4>
                  <p className="text-xs text-white/55">{t.address}, {t.city}</p>
                  <p className="text-xs text-white/70">Screens: {t.screens?.map((s) => `${s.name} (${s.layoutPreset})`).join(", ") || "None yet"}</p>
                </div>)}
            </div>
          </div>}

        {tab === "shows" && <div className="space-y-6">
            <form
    onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api.post("/admin/shows", newShow);
        setNotice("Show scheduled.");
        void loadData();
      } catch (err) {
        setNotice(err.message);
      }
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
  >
              <h3 className="md:col-span-3 font-display font-semibold text-white text-sm">Schedule Show (Blocks Overlaps + Cleaning Buffer)</h3>
              <select value={newShow.movieId} onChange={(e) => setNewShow({ ...newShow, movieId: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                {movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
              <select value={newShow.theatreId} onChange={(e) => {
    const t = theatres.find((x) => x.id === e.target.value);
    setNewShow({ ...newShow, theatreId: e.target.value, screenId: t?.screens?.[0]?.id || "" });
  }} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                {theatres.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select value={newShow.screenId} onChange={(e) => setNewShow({ ...newShow, screenId: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                {selectedTheatreObj?.screens?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input type="date" value={newShow.date} onChange={(e) => setNewShow({ ...newShow, date: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input type="time" value={newShow.startTime} onChange={(e) => setNewShow({ ...newShow, startTime: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <select value={newShow.format} onChange={(e) => setNewShow({ ...newShow, format: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                <option value="2D">2D</option>
                <option value="3D">3D</option>
                <option value="IMAX 3D">IMAX 3D</option>
                <option value="4DX">4DX</option>
              </select>
              <button type="submit" className="btn-brand py-2 px-4 rounded-lg text-xs font-semibold md:w-fit">Schedule Show</button>
            </form>

            <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-white/50">
                  <tr>
                    <th className="px-4 py-3">Movie</th>
                    <th className="px-4 py-3">Theatre</th>
                    <th className="px-4 py-3">Date / Time</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {shows.slice(0, 25).map((s) => <tr key={s.id}>
                      <td className="px-4 py-3 text-white">{s.movieTitle}</td>
                      <td className="px-4 py-3 text-white/65">{s.theatreName}</td>
                      <td className="px-4 py-3 font-mono-tabular">{s.date} {s.startTime}</td>
                      <td className="px-4 py-3">{s.format}</td>
                      <td className="px-4 py-3 text-right">
                        <button
    type="button"
    onClick={async () => {
      await api.post(`/admin/shows/${s.id}/cancel`);
      setNotice("Show cancelled and confirmed bookings refunded.");
      void loadData();
    }}
    className="text-xs text-[#FF1A1A] hover:underline"
  >
                          Cancel & Refund
                        </button>
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>
          </div>}

        {tab === "bookings" && <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-white/50">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Movie</th>
                  <th className="px-4 py-3">Show</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {bookings.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-white/45">No bookings yet.</td></tr> : bookings.map((b) => <tr key={String(b.id)}>
                      <td className="px-4 py-3 font-mono-tabular text-white">{String(b.bookingRef)}</td>
                      <td className="px-4 py-3 text-white/70">{String(b.customerEmail)}</td>
                      <td className="px-4 py-3">{String(b.movieTitle)}</td>
                      <td className="px-4 py-3 font-mono-tabular">{String(b.showDate)} {String(b.showTime)}</td>
                      <td className="px-4 py-3 font-semibold text-[#FF1A1A]">{String(b.status)}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">₹{String(b.pricing?.grandTotal || 0)}</td>
                    </tr>)}
              </tbody>
            </table>
          </div>}

        {tab === "customers" && <div className="space-y-6">
            <form
    onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api.post("/admin/staff", newStaff);
        setNotice(`Created ticket staff account ${newStaff.email}.`);
        setNewStaff({ name: "", email: "", password: "" });
        void loadData();
      } catch (err) {
        setNotice(err.message);
      }
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-4 gap-3"
  >
              <h3 className="md:col-span-4 font-display font-semibold text-white text-sm">Create Gate Ticket Staff Account</h3>
              <input required placeholder="Full Name" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input required type="email" placeholder="Staff Email" value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input required type="password" placeholder="Password (8+ chars)" value={newStaff.password} onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <button type="submit" className="btn-brand py-2 px-4 rounded-lg text-xs font-semibold">Add Staff</button>
            </form>

            <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-white/50">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Active</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {customers.map((c) => <tr key={String(c.id)}>
                      <td className="px-4 py-3 text-white">{String(c.name)}</td>
                      <td className="px-4 py-3 text-white/65">{String(c.email)}</td>
                      <td className="px-4 py-3">{String(c.role)}</td>
                      <td className="px-4 py-3">{c.active ? "Active" : "Disabled"}</td>
                      <td className="px-4 py-3 text-right">
                        {c.id !== user.id && <button
    type="button"
    onClick={async () => {
      await api.patch(`/admin/customers/${c.id}/toggle-active`);
      void loadData();
    }}
    className="text-xs text-[#FF1A1A] hover:underline"
  >
                            {c.active ? "Deactivate" : "Activate"}
                          </button>}
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>
          </div>}

        {tab === "payments" && <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-white/50">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payments.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-white/45">No payment records yet.</td></tr> : payments.map((p) => <tr key={p.id}>
                      <td className="px-4 py-3 font-mono-tabular text-white/80">{p.providerOrderId}</td>
                      <td className="px-4 py-3 font-mono-tabular">{p.bookingRef}</td>
                      <td className="px-4 py-3 text-white/60">{p.customerEmail}</td>
                      <td className="px-4 py-3 font-semibold text-[#FF1A1A]">{p.status}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">₹{p.amount}</td>
                    </tr>)}
              </tbody>
            </table>
          </div>}

        {tab === "coupons" && <div className="space-y-6">
            <form
    onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api.post("/admin/coupons", {
          ...newCoupon,
          value: Number(newCoupon.value),
          maxDiscount: Number(newCoupon.maxDiscount),
          minAmount: Number(newCoupon.minAmount),
          totalLimit: Number(newCoupon.totalLimit),
          perUserLimit: Number(newCoupon.perUserLimit)
        });
        setNotice(`Created coupon ${newCoupon.code}.`);
        setNewCoupon({ ...newCoupon, code: "", description: "" });
        void loadData();
      } catch (err) {
        setNotice(err.message);
      }
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
  >
              <h3 className="md:col-span-3 font-display font-semibold text-white text-sm">Create Promo Coupon</h3>
              <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs font-mono-tabular text-white" />
              <input required placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <select value={newCoupon.discountType} onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white">
                <option value="FLAT">Flat ₹</option>
                <option value="PERCENT">Percentage %</option>
              </select>
              <input type="number" placeholder="Value" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <input type="number" placeholder="Min Order ₹" value={newCoupon.minAmount} onChange={(e) => setNewCoupon({ ...newCoupon, minAmount: Number(e.target.value) })} className="px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs text-white" />
              <button type="submit" className="btn-brand py-2 px-4 rounded-lg text-xs font-semibold md:w-fit">Save Coupon</button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {coupons.map((c) => <div key={c.id} className="rounded-xl bg-[#111115] border border-white/10 p-4 space-y-1">
                  <p className="font-mono-tabular font-bold text-[#FF1A1A]">{c.code}</p>
                  <p className="text-xs text-white/75">{c.description}</p>
                  <p className="text-[11px] text-white/45 font-mono-tabular">Used {c.usedCount} / {c.totalLimit}</p>
                </div>)}
            </div>
          </div>}

        {tab === "audit" && <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-white/50">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {auditLogs.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-white/45">No admin actions logged yet.</td></tr> : auditLogs.map((a) => <tr key={String(a.id)}>
                      <td className="px-4 py-3 font-mono-tabular text-white/55">{new Date(String(a.createdAt)).toLocaleString()}</td>
                      <td className="px-4 py-3">{String(a.actorEmail)}</td>
                      <td className="px-4 py-3 font-semibold text-[#FF1A1A]">{String(a.action)}</td>
                      <td className="px-4 py-3 text-white/70">{String(a.details)}</td>
                    </tr>)}
              </tbody>
            </table>
          </div>}

        {tab === "settings" && <form
    onSubmit={async (e) => {
      e.preventDefault();
      await api.patch("/admin/settings", {
        seatLockMinutes: Number(settings.seatLockMinutes || 5),
        cancellationCutoffMinutes: Number(settings.cancellationCutoffMinutes || 120),
        cancellationFeePercent: Number(settings.cancellationFeePercent || 15),
        convenienceFeePerTicket: Number(settings.convenienceFeePerTicket || 35),
        taxPercent: Number(settings.taxPercent || 18),
        maxSeatsPerBooking: Number(settings.maxSeatsPerBooking || 8)
      });
      setNotice("Platform settings saved.");
    }}
    className="rounded-xl bg-[#111115] border border-white/10 p-6 max-w-xl space-y-4"
  >
            {[
    { key: "seatLockMinutes", label: "Seat Lock Timeout (minutes)" },
    { key: "maxSeatsPerBooking", label: "Max Seats Per Booking" },
    { key: "convenienceFeePerTicket", label: "Convenience Fee Per Ticket (₹)" },
    { key: "taxPercent", label: "GST Tax (%)" },
    { key: "cancellationCutoffMinutes", label: "Cancellation Cutoff Before Show (minutes)" },
    { key: "cancellationFeePercent", label: "Cancellation Fee (%)" }
  ].map((field) => <div key={field.key}>
                <label className="block text-xs text-white/65 mb-1">{field.label}</label>
                <input
    type="number"
    value={settings[field.key] ?? ""}
    onChange={(e) => setSettings({ ...settings, [field.key]: Number(e.target.value) })}
    className="w-full px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-sm font-mono-tabular text-white"
  />
              </div>)}
            <button type="submit" className="btn-brand px-5 py-2.5 rounded-lg text-xs font-semibold">Save Settings</button>
          </form>}
      </main>
    </div>;
}
export {
  AdminDashboardPage
};
