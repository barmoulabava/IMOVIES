import { useEffect, useMemo, useState } from "react";
import { Bell, Calendar, Clock, Heart, MapPin, Play, Star } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { PosterArtwork } from "../../components/common/PosterArtwork";
import { TrailerModal } from "../../components/movie/TrailerModal";
import { TmdbAttribution } from "../../components/common/TmdbAttribution";
function MovieDetailPage() {
  const { idOrSlug } = useParams();
  const { user, city } = useAuth();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [shows, setShows] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [tmdbError, setTmdbError] = useState(null);
  const [isTmdbOnly, setIsTmdbOnly] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [isFav, setIsFav] = useState(false);
  const [notify, setNotify] = useState(false);
  useEffect(() => {
    if (!idOrSlug) return;
    let active = true;
    setLoading(true);
    setTmdbError(null);
    setIsTmdbOnly(false);
    const loadTmdbFallback = async (tmdbId) => {
      try {
        const res = await api.get(`/tmdb/movie/${tmdbId}`);
        if (!active) return;
        if (res.movie) {
          setMovie(res.movie);
          setIsTmdbOnly(true);
          setShows([]);
        } else {
          setMovie(null);
          setTmdbError(res.error || "Movie not found on TMDB.");
        }
      } catch (err) {
        if (!active) return;
        setMovie(null);
        setTmdbError(err instanceof Error ? err.message : "Unable to load movie details.");
      }
    };
    const run = async () => {
      try {
        if (idOrSlug.startsWith("tmdb-")) {
          const parsedId = Number(idOrSlug.replace("tmdb-", ""));
          await loadTmdbFallback(parsedId);
          return;
        }
        const m = await api.get(`/movies/${idOrSlug}`);
        if (!active) return;
        setMovie(m);
        setIsFav(Boolean(m.isFavourite));
        setNotify(Boolean(m.notifyOnRelease));
        const cityParam = city && city !== "All" ? `&city=${encodeURIComponent(city)}` : "";
        const showList = await api.get(`/shows?movieId=${m.id}${cityParam}`);
        if (!active) return;
        setShows(showList || []);
        const dates = Array.from(new Set((showList || []).map((s) => s.date))).sort();
        if (dates.length > 0) setSelectedDate(dates[0]);
      } catch {
        const trailingId = Number(idOrSlug.split("-").pop());
        if (Number.isInteger(trailingId) && trailingId > 0) {
          await loadTmdbFallback(trailingId);
        } else if (active) {
          setMovie(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [idOrSlug, city]);
  const availableDates = useMemo(
    () => Array.from(new Set(shows.map((s) => s.date))).sort(),
    [shows]
  );
  const groupedByTheatre = useMemo(() => {
    const map = /* @__PURE__ */ new Map();
    for (const s of shows) {
      if (selectedDate && s.date !== selectedDate) continue;
      if (!map.has(s.theatreId)) {
        map.set(s.theatreId, {
          theatreName: s.theatreName || "Theatre",
          address: s.theatreAddress || "",
          city: s.theatreCity || "",
          shows: []
        });
      }
      map.get(s.theatreId).shows.push(s);
    }
    return Array.from(map.entries());
  }, [shows, selectedDate]);
  const handleToggleFav = async (notifyOnly = false) => {
    if (!movie || isTmdbOnly) return;
    if (!user) {
      navigate("/login");
      return;
    }
    const res = await api.post("/favourites/toggle", {
      movieId: movie.id,
      notifyOnRelease: notifyOnly
    });
    setIsFav(res.isFavourite);
    setNotify(res.notifyOnRelease);
  };
  if (loading) {
    return <div className="min-h-screen bg-[#050505] pt-24 max-w-[1440px] mx-auto px-4 md:px-8">
        <div className="h-[420px] rounded-2xl skeleton" />
      </div>;
  }
  if (!movie) {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-3xl text-white">Movie not found</h1>
        {tmdbError && <p className="text-sm text-white/60 mt-3 max-w-md mx-auto">{tmdbError}</p>}
        <Link to="/telugu-movies" className="btn-brand inline-block mt-6 px-6 py-3 rounded-lg text-sm font-semibold">
          Browse Telugu Movies
        </Link>
      </div>;
  }
  return <div className="min-h-screen bg-[#050505]">
      {
    /* Backdrop Hero */
  }
      <section className="relative pt-24 pb-12 overflow-hidden border-b border-white/10">
        {movie.backdropUrl && <img
    src={movie.backdropUrl}
    alt={movie.title}
    referrerPolicy="no-referrer"
    className="absolute inset-0 w-full h-full object-cover opacity-35"
  />}
        <div
    className="absolute inset-0"
    style={{
      background: "linear-gradient(180deg, rgba(5,5,5,0.65) 0%, rgba(5,5,5,0.92) 75%, #050505 100%)"
    }}
  />

        <div className="relative max-w-[1440px] mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8 items-end">
          <div className="w-56 md:w-full rounded-xl overflow-hidden border border-white/15 shadow-2xl">
            <PosterArtwork
    src={movie.posterUrl}
    alt={movie.title}
    title={movie.title}
    language={movie.languageLabel}
    className="w-full h-full"
  />
          </div>

          <div className="space-y-4">
            <p className="text-xs text-white/60">
              {movie.languageLabel}
              <span aria-hidden="true"> · </span>
              {movie.certification}
              <span aria-hidden="true"> · </span>
              {movie.formats.join(" / ")}
              <span aria-hidden="true"> · </span>
              {movie.releaseDate ? movie.releaseDateConfirmed ? `Released ${movie.releaseDate}` : `Tentative: ${movie.releaseDate}` : "Release date TBA"}
            </p>

            <div>
              <h1 className="font-display font-bold text-3xl md:text-5xl text-white leading-tight">
                {movie.title}
              </h1>
              {movie.teluguTitle && <p className="font-telugu text-xl text-white/70 mt-1">{movie.teluguTitle}</p>}
              {movie.tagline && <p className="text-sm italic text-white/55 mt-1">{movie.tagline}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-white/75">
              {movie.rating !== null && movie.rating > 0 && <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Star className="w-4 h-4 text-[#FF1A1A] fill-[#FF1A1A]" />
                  {movie.rating.toFixed(1)} / 10 ({movie.ratingSource})
                </span>}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#FF1A1A]" />
                {Math.floor(movie.durationMinutes / 60)}h {movie.durationMinutes % 60}m
              </span>
              {movie.genres.length > 0 && <span>{movie.genres.join(" · ")}</span>}
              <span>Directed by {movie.director}</span>
            </div>

            <p className="text-sm md:text-base text-white/75 max-w-2xl leading-relaxed">{movie.synopsis}</p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
    type="button"
    onClick={() => setTrailerOpen(true)}
    className="btn-brand inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold"
  >
                <Play className="w-4 h-4 fill-white" />
                Watch Trailer
              </button>

              {!isTmdbOnly && <button
    type="button"
    onClick={() => void handleToggleFav(false)}
    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${isFav ? "border-[#FF1A1A] bg-[#FF1A1A]/15 text-white" : "border-white/20 text-white/85 hover:border-white/50"}`}
  >
                  <Heart className={`w-4 h-4 ${isFav ? "fill-[#FF1A1A] text-[#FF1A1A]" : ""}`} />
                  {isFav ? "Saved" : "Favourite"}
                </button>}

              {!isTmdbOnly && movie.status === "COMING_SOON" && <button
    type="button"
    onClick={() => void handleToggleFav(true)}
    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${notify ? "border-[#FF1A1A] bg-[#FF1A1A]/15 text-white" : "border-white/20 text-white/85 hover:border-white/50"}`}
  >
                  <Bell className="w-4 h-4" />
                  {notify ? "Alert enabled" : "Notify me"}
                </button>}

              {isTmdbOnly && <Link
    to="/theatres?nearby=1"
    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/20 text-sm font-medium text-white hover:border-[#FF1A1A] transition-colors"
  >
                  <MapPin className="w-4 h-4 text-[#FF1A1A]" />
                  Find Theatres Near Me
                </Link>}
            </div>
          </div>
        </div>
      </section>

      {
    /* Cast & Crew */
  }
      {movie.cast.length > 0 && <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 border-b border-white/10">
          <h2 className="font-display font-bold text-xl text-white mb-5">Cast &amp; Crew</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {movie.cast.map((member) => <div key={member.name} className="rounded-xl bg-[#111115] border border-white/10 overflow-hidden">
                {member.profileUrl ? <img
    src={member.profileUrl}
    alt={member.name}
    referrerPolicy="no-referrer"
    className="w-full h-40 object-cover object-top bg-[#050505]"
  /> : <div className="w-full h-24 bg-[#17171d] flex items-center justify-center text-white/30 font-display text-2xl font-bold">
                    {member.name.slice(0, 1)}
                  </div>}
                <div className="p-3">
                  <p className="font-display font-semibold text-white text-sm truncate">{member.name}</p>
                  <p className="text-xs text-white/55 mt-0.5 truncate">{member.role}</p>
                </div>
              </div>)}
          </div>
        </section>}

      {
    /* Showtimes */
  }
      <section id="showtimes" className="max-w-[1440px] mx-auto px-4 md:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-white">Showtimes &amp; Tickets</h2>
            <p className="text-sm text-white/55 mt-1">
              {isTmdbOnly ? "Live TMDB discovery title — check nearby cinemas or browse active IMOVIES auditorium shows." : `Showing live schedules in ${city === "All" ? "all cities" : city}.`}
            </p>
          </div>

          {availableDates.length > 0 && <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {availableDates.map((d) => {
    const dt = /* @__PURE__ */ new Date(`${d}T00:00:00`);
    const label = dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    return <button
      key={d}
      type="button"
      onClick={() => setSelectedDate(d)}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${selectedDate === d ? "bg-[#FF1A1A] text-white" : "bg-[#111115] border border-white/10 text-white/75 hover:text-white"}`}
    >
                    <Calendar className="w-3.5 h-3.5" />
                    {label}
                  </button>;
  })}
            </div>}
        </div>

        {groupedByTheatre.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-10 text-center space-y-3">
            <p className="font-display font-semibold text-white text-lg">
              {isTmdbOnly ? "Live TMDB preview — no IMOVIES hall schedule assigned yet" : movie.status === "COMING_SOON" ? "Bookings open soon" : `No active shows scheduled in ${city} right now`}
            </p>
            <p className="text-sm text-white/55 max-w-md mx-auto">
              {isTmdbOnly ? "Use Theatres Near Me to locate real cinemas near you on OpenStreetMap with directions and demo timings." : movie.status === "COMING_SOON" ? 'Enable "Notify me" above and we will alert you when tickets go live.' : "Switch your city selector in the top bar to view theatres in other cities."}
            </p>
            {isTmdbOnly && <div className="pt-2">
                <Link to="/theatres?nearby=1" className="btn-brand inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold">
                  <MapPin className="w-4 h-4" />
                  Open Theatres Near Me
                </Link>
              </div>}
          </div> : <div className="space-y-4">
            {groupedByTheatre.map(([theatreId, group]) => <div key={theatreId} className="rounded-xl bg-[#111115] border border-white/10 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-white text-lg">{group.theatreName}</h3>
                  <p className="text-xs text-white/55 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#FF1A1A]" />
                    {group.address}, {group.city}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {group.shows.map((show) => <Link
    key={show.id}
    to={`/book/${show.id}`}
    className="group min-w-[112px] px-4 py-2.5 rounded-lg bg-[#050505] border border-white/15 hover:border-[#FF1A1A] hover:bg-[#FF1A1A]/10 transition-all text-center"
  >
                      <p className="font-mono-tabular text-sm font-semibold text-white group-hover:text-[#FF1A1A]">
                        {show.startTime}
                      </p>
                      <p className="text-[10px] text-white/55 mt-0.5">
                        {show.format} · {show.layoutPreset === "DIAMOND" ? "Diamond" : "Standard"}
                      </p>
                    </Link>)}
                </div>
              </div>)}
          </div>}

        {(isTmdbOnly || movie.ratingSource === "TMDB") && <TmdbAttribution className="mt-8 pt-6 border-t border-white/10" />}
      </section>

      <TrailerModal
    open={trailerOpen}
    title={movie.title}
    youtubeKey={movie.trailerYoutubeKey}
    onClose={() => setTrailerOpen(false)}
  />
    </div>;
}
export {
  MovieDetailPage
};
