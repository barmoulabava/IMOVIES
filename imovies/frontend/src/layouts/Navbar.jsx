import { useEffect, useRef, useState } from "react";
import { Bell, Check, Globe, LogOut, MapPin, Menu, Search, Shield, Ticket, User, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { api } from "../services/api";
import { LANGUAGE_OPTIONS } from "../utils/languages";
import { BrandLogo } from "../components/common/BrandLogo";
import { resolveMoviePoster, resolveMovieTitle } from "../utils/poster";
const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/movies", label: "Movies" },
  { to: "/telugu-movies", label: "Telugu" },
  { to: "/upcoming", label: "Upcoming" },
  { to: "/theatres", label: "Theatres" },
  { to: "/offers", label: "Offers" }
];
function Navbar() {
  const { user, city, setCity, language, setLanguage, notifications, unreadCount, logout, markAllNotificationsRead } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [cities, setCities] = useState(["Hyderabad", "Visakhapatnam", "Bengaluru"]);
  const [cityOpen, setCityOpen] = useState(false);
  const langMenuRef = useRef(null);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const onDocClick = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);
  useEffect(() => {
    api.get("/cities").then((list) => list?.length && setCities(list)).catch(() => {
    });
  }, []);
  useEffect(() => {
    if (!searchOpen || searchQuery.trim().length < 2) {
      setSuggestions([]);
      setSearchLoading(false);
      return;
    }
    let active = true;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      const q = encodeURIComponent(searchQuery.trim());
      const langParam = language !== "all" ? `&language=${language}` : "";
      const tmdbLang = encodeURIComponent(language);
      Promise.all([
        api.get(`/movies?q=${q}${langParam}`).catch(() => []),
        api.get(`/tmdb/search?q=${q}&lang=${tmdbLang}`).catch(() => ({ configured: false, movies: [] }))
      ]).then(([localList, tmdbRes]) => {
        if (!active) return;
        const merged = [...tmdbRes?.movies || [], ...localList || []];
        const seen = /* @__PURE__ */ new Set();
        const unique = merged.filter((m) => {
          if (language !== "all" && m.originalLanguage !== language) return false;
          const key = `${m.title.toLowerCase()}:${m.originalLanguage}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setSuggestions(unique.slice(0, 6));
      }).finally(() => {
        if (active) setSearchLoading(false);
      });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, language]);
  const firstName = user?.name?.split(" ")[0] || "";
  const isHome = location.pathname === "/";
  const currentLangOption = LANGUAGE_OPTIONS.find((o) => o.code === language) || LANGUAGE_OPTIONS[0];
  return <header
    className={`fixed top-0 inset-x-0 z-50 bg-[#000000] transition-colors duration-300 ${scrolled || !isHome ? "border-b border-white/10" : ""}`}
  >
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
        {
    /* Left: Brand & Mobile Menu */
  }
        <div className="flex items-center gap-3 shrink-0">
          <button
    type="button"
    aria-label="Toggle menu"
    onClick={() => setMobileOpen((v) => !v)}
    className="lg:hidden p-2 -ml-2 text-white/85 hover:text-white"
  >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>
        </div>

        {
    /* Center: Clean single-line text nav links */
  }
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
          {NAV_LINKS.map((link) => {
    const active = link.to === "/" ? location.pathname === "/" : location.pathname.startsWith(link.to);
    return <Link
      key={link.to}
      to={link.to}
      className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${active ? "text-white" : "text-white/65 hover:text-white"}`}
    >
                {link.label}
                {active && <span className="absolute inset-x-0 -bottom-1 h-[2px] bg-[#FF1A1A] rounded-full" />}
              </Link>;
  })}
        </nav>

        {
    /* Right: Actions */
  }
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          {
    /* City selector */
  }
          <div className="relative hidden sm:block">
            <button
    type="button"
    onClick={() => {
      setCityOpen((v) => !v);
      setNotifOpen(false);
      setLangOpen(false);
    }}
    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white/80 hover:text-white whitespace-nowrap"
  >
              <MapPin className="w-3.5 h-3.5 text-[#FF1A1A]" />
              <span>{city}</span>
            </button>
            {cityOpen && <div className="absolute right-0 mt-2 w-44 rounded-lg bg-[#111115] border border-white/15 shadow-2xl py-1 z-50">
                {["All", ...cities].map((c) => <button
    key={c}
    type="button"
    onClick={() => {
      setCity(c);
      setCityOpen(false);
    }}
    className={`w-full text-left px-3.5 py-2 text-xs transition-colors ${city === c ? "text-[#FF1A1A] bg-white/5" : "text-white/80 hover:bg-white/5"}`}
  >
                    {c === "All" ? "All Cities" : c}
                  </button>)}
                <div className="border-t border-white/10 mt-1 pt-1">
                  <button
    type="button"
    onClick={() => {
      setCityOpen(false);
      navigate("/theatres?searchCity=1");
    }}
    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#FF1A1A] hover:bg-white/5 transition-colors"
  >
                    Search all Indian cities...
                  </button>
                </div>
              </div>}
          </div>

          <button
    type="button"
    aria-label="Search movies"
    onClick={() => {
      setSearchOpen(true);
      setNotifOpen(false);
      setLangOpen(false);
    }}
    className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
  >
            <Search className="w-4 h-4" />
          </button>

          {
    /* Globe Language Selector synced with Home tabs */
  }
          <div className="relative" ref={langMenuRef}>
            <button
    type="button"
    aria-label="Select language"
    aria-expanded={langOpen}
    onClick={() => {
      setLangOpen((v) => !v);
      setCityOpen(false);
      setNotifOpen(false);
    }}
    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap"
  >
              <Globe className="w-3.5 h-3.5 text-[#FF1A1A]" />
              <span className="hidden sm:inline">{currentLangOption.short}</span>
            </button>
            {langOpen && <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#111115] border border-white/15 shadow-2xl py-1.5 z-50">
                <p className="px-3.5 py-1.5 text-[10px] tracking-[0.12em] uppercase text-white/45">
                  Movie Language
                </p>
                {LANGUAGE_OPTIONS.map((opt) => {
    const selected = opt.code === language;
    return <button
      key={opt.code}
      type="button"
      onClick={() => {
        setLanguage(opt.code);
        setLangOpen(false);
      }}
      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs transition-colors ${selected ? "text-[#FF1A1A] bg-[#FF1A1A]/10 font-semibold" : "text-white/80 hover:bg-white/5 hover:text-white"}`}
    >
                      <span>{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#FF1A1A]" />}
                    </button>;
  })}
              </div>}
          </div>

          {user && <div className="relative">
              <button
    type="button"
    aria-label="Notifications"
    onClick={() => {
      setNotifOpen((v) => !v);
      setCityOpen(false);
      setLangOpen(false);
    }}
    className="relative w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
  >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF1A1A]" />}
              </button>
              {notifOpen && <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl bg-[#111115] border border-white/15 shadow-2xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                    <span className="text-sm font-semibold text-white">Notifications</span>
                    {unreadCount > 0 && <button
    type="button"
    onClick={() => void markAllNotificationsRead()}
    className="text-[11px] text-[#FF1A1A] hover:underline"
  >
                        Mark all read
                      </button>}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                    {notifications.length === 0 ? <p className="px-4 py-6 text-xs text-white/50 text-center">No notifications yet.</p> : notifications.slice(0, 8).map((n) => <button
    key={n.id}
    type="button"
    onClick={() => {
      setNotifOpen(false);
      if (n.link) navigate(n.link);
    }}
    className={`w-full text-left px-4 py-3 hover:bg-white/5 transition-colors ${n.read ? "opacity-65" : ""}`}
  >
                          <p className="text-xs font-semibold text-white">{n.title}</p>
                          <p className="text-[11px] text-white/60 mt-0.5 line-clamp-2">{n.message}</p>
                        </button>)}
                  </div>
                </div>}
            </div>}

          {user ? <div className="flex items-center gap-2 pl-1">
              <Link
    to={user.role === "ADMIN" || user.role === "TICKET_STAFF" ? "/admin/dashboard" : "/dashboard"}
    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111115] border border-white/15 hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
  >
                {user.role === "ADMIN" || user.role === "TICKET_STAFF" ? <Shield className="w-3.5 h-3.5 text-[#FF1A1A]" /> : <User className="w-3.5 h-3.5 text-[#FF1A1A]" />}
                <span className="text-xs font-medium text-white hidden sm:inline">
                  Hello, {firstName}
                </span>
              </Link>
              <button
    type="button"
    aria-label="Log out"
    onClick={async () => {
      await logout();
      navigate("/");
    }}
    className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
  >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div> : <Link
    to="/login"
    className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
  >
              Sign In
            </Link>}
        </div>
      </div>

      {
    /* Mobile navigation drawer */
  }
      {mobileOpen && <div className="lg:hidden bg-[#050505] border-t border-white/10 px-4 py-4 space-y-2">
          {NAV_LINKS.map((link) => <Link
    key={link.to}
    to={link.to}
    onClick={() => setMobileOpen(false)}
    className="block py-2.5 px-3 rounded-lg text-sm font-medium text-white/85 hover:bg-white/5 hover:text-white"
  >
              {link.label}
            </Link>)}
          <div className="pt-3 border-t border-white/10">
            <p className="text-[11px] text-white/45 mb-2 px-1">Movie Language</p>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => <button
    key={opt.code}
    type="button"
    onClick={() => {
      setLanguage(opt.code);
      setMobileOpen(false);
    }}
    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${language === opt.code ? "bg-[#FF1A1A] border-[#FF1A1A] text-white" : "bg-[#111115] border-white/10 text-white/75"}`}
  >
                  {opt.label}
                </button>)}
            </div>
          </div>
          <div className="pt-2 border-t border-white/10 flex flex-wrap gap-3 text-xs text-white/60">
            <Link to="/support" onClick={() => setMobileOpen(false)} className="py-1 hover:text-white">
              Support
            </Link>
            <Link to="/about" onClick={() => setMobileOpen(false)} className="py-1 hover:text-white">
              About
            </Link>
            <Link to="/admin/login" onClick={() => setMobileOpen(false)} className="py-1 hover:text-[#FF1A1A]">
              Admin Portal
            </Link>
          </div>
          {user && <Link
    to="/dashboard"
    onClick={() => setMobileOpen(false)}
    className="flex items-center gap-2 py-2.5 px-3 rounded-lg bg-[#111115] border border-white/10 text-sm text-white"
  >
              <Ticket className="w-4 h-4 text-[#FF1A1A]" />
              My Bookings & Tickets
            </Link>}
        </div>}

      {
    /* Language-aware Search overlay */
  }
      {searchOpen && <div
    className="fixed inset-0 z-[70] bg-black/80 flex items-start justify-center pt-20 px-4"
    onClick={() => setSearchOpen(false)}
  >
          <div
    className="w-full max-w-xl rounded-2xl bg-[#111115] border border-white/15 shadow-2xl overflow-hidden"
    onClick={(e) => e.stopPropagation()}
  >
            <form
    onSubmit={(e) => {
      e.preventDefault();
      setSearchOpen(false);
      const langQ = language !== "all" ? `&language=${language}` : "";
      navigate(`/movies?q=${encodeURIComponent(searchQuery.trim())}${langQ}`);
    }}
    className="flex items-center gap-3 px-4 py-3 border-b border-white/10"
  >
              <Search className="w-4 h-4 text-[#FF1A1A]" />
              <input
    autoFocus
    type="text"
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    placeholder={language === "all" ? "Search movies in any language, genres, directors..." : `Search ${currentLangOption.label} movies...`}
    className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
  />
              {language !== "all" && <button
    type="button"
    onClick={() => setLanguage("all")}
    className="px-2 py-1 rounded bg-[#FF1A1A]/15 border border-[#FF1A1A]/40 text-[10px] font-semibold text-white whitespace-nowrap"
  >
                  {currentLangOption.label} ×
                </button>}
              <button
    type="button"
    aria-label="Close search"
    onClick={() => setSearchOpen(false)}
    className="text-white/60 hover:text-white"
  >
                <X className="w-4 h-4" />
              </button>
            </form>

            {searchQuery.trim().length >= 2 && <div className="max-h-96 overflow-y-auto">
                {searchLoading ? <p className="px-4 py-6 text-xs text-white/50 text-center">Searching movies...</p> : suggestions.length === 0 ? <div className="px-4 py-6 text-center space-y-2">
                    <p className="text-sm text-white/75">
                      No {language === "all" ? "" : `${currentLangOption.label} `}movies found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                    {language !== "all" && <button
    type="button"
    onClick={() => setLanguage("all")}
    className="text-xs text-[#FF1A1A] hover:underline"
  >
                        Search across All languages
                      </button>}
                  </div> : <div className="divide-y divide-white/5">
                    {suggestions.map((m) => <button
    key={m.id}
    type="button"
    onClick={() => {
      setSearchOpen(false);
      navigate(`/movies/${m.slug}`);
    }}
    className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/5 transition-colors"
  >
                        <img
    src={resolveMoviePoster(m, language)}
    alt={m.title}
    referrerPolicy="no-referrer"
    className="w-10 h-14 object-cover rounded bg-[#050505]"
  />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {resolveMovieTitle(m, language)}
                          </p>
                          <p className="text-xs text-white/55 truncate">
                            {m.languageLabel}
                            {m.genres.length > 0 ? ` · ${m.genres.slice(0, 2).join(", ")}` : ""}
                            {m.certification ? ` · ${m.certification}` : ""}
                          </p>
                        </div>
                      </button>)}
                  </div>}
              </div>}
          </div>
        </div>}
    </header>;
}
export {
  Navbar
};
