import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Calendar, Play, RefreshCw, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
import { MovieCard } from "../../components/movie/MovieCard";
import { TrailerModal } from "../../components/movie/TrailerModal";
import { TmdbAttribution } from "../../components/common/TmdbAttribution";
function TeluguMoviesPage() {
  const [tmdb, setTmdb] = useState(null);
  const [localMovies, setLocalMovies] = useState([]);
  const [genre, setGenre] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trailerMovie, setTrailerMovie] = useState(null);
  const loadData = async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [tmdbRes, localRes] = await Promise.all([
        api.get(`/tmdb/telugu${forceRefresh ? "?refresh=1" : ""}`).catch(() => null),
        api.get("/movies?language=te").catch(() => [])
      ]);
      setTmdb(tmdbRes);
      setLocalMovies(localRes || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  useEffect(() => {
    void loadData(false);
  }, []);
  const hasLiveTmdb = Boolean(tmdb?.configured && !tmdb.error && (tmdb.nowShowing.length || tmdb.popular.length || tmdb.upcoming.length));
  const nowShowing = hasLiveTmdb ? tmdb.nowShowing : localMovies.filter((m) => m.status === "NOW_SHOWING");
  const popular = hasLiveTmdb ? tmdb.popular : localMovies;
  const upcoming = hasLiveTmdb ? tmdb.upcoming : localMovies.filter((m) => m.status === "COMING_SOON");
  const heroMovie = nowShowing[0] || popular[0] || localMovies[0];
  const nextRelease = upcoming[0];
  const daysUntil = nextRelease?.releaseDate ? Math.max(
    0,
    Math.ceil((new Date(nextRelease.releaseDate).getTime() - Date.now()) / (1e3 * 60 * 60 * 24))
  ) : null;
  const allCombined = useMemo(() => {
    const seen = /* @__PURE__ */ new Set();
    return [...nowShowing, ...popular, ...upcoming].filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [nowShowing, popular, upcoming]);
  const genres = useMemo(
    () => ["All", ...Array.from(new Set(allCombined.flatMap((m) => m.genres)))],
    [allCombined]
  );
  const filteredPopular = genre === "All" ? popular : popular.filter((m) => m.genres.includes(genre));
  return <div className="min-h-screen bg-[#050505] pt-16">
      {
    /* Telugu Cinema Hero Banner */
  }
      <section className="relative overflow-hidden border-b border-white/10">
        {heroMovie?.backdropUrl && <img
    src={heroMovie.backdropUrl}
    alt={heroMovie.title}
    referrerPolicy="no-referrer"
    className="absolute inset-0 w-full h-full object-cover opacity-45"
  />}
        <div
    className="absolute inset-0"
    style={{
      background: "linear-gradient(90deg, #050505 0%, rgba(5,5,5,0.88) 48%, rgba(5,5,5,0.5) 100%)"
    }}
  />
        <div className="relative max-w-[1440px] mx-auto px-4 md:px-8 py-16 md:py-24 flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="max-w-2xl">
            <p className="font-telugu text-sm text-[#FF1A1A] font-medium mb-2">
              తెలుగు సినిమా వేదిక
            </p>
            <h1 className="font-display font-bold text-4xl md:text-5xl text-white leading-tight">
              Telugu <span className="text-[#FF1A1A]">Cinema</span>
            </h1>
            <p className="text-base text-white/70 mt-3 max-w-xl">
              Now Showing, Popular, and Upcoming Telugu movies fetched through our cached TMDB backend proxy with posters, backdrops, trailers, and cast.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {heroMovie?.trailerYoutubeKey && <button
    type="button"
    onClick={() => setTrailerMovie(heroMovie)}
    className="btn-brand inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold"
  >
                  <Play className="w-4 h-4 fill-white" />
                  Watch Featured Trailer
                </button>}

              <button
    type="button"
    disabled={refreshing}
    onClick={() => void loadData(true)}
    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/20 bg-[#111115]/80 text-sm font-medium text-white hover:border-[#FF1A1A] transition-colors disabled:opacity-50"
  >
                <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Refreshing..." : "Refresh TMDB Feed"}
              </button>
            </div>
          </div>

          {nextRelease && daysUntil !== null && <div className="rounded-xl bg-[#111115]/95 border border-white/15 p-5 min-w-[260px]">
              <p className="text-xs text-white/55 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#FF1A1A]" />
                Next Telugu Release
              </p>
              <p className="font-display font-bold text-white text-lg mt-1 line-clamp-1">
                {nextRelease.title}
              </p>
              {nextRelease.teluguTitle && <p className="font-telugu text-xs text-white/60 truncate">{nextRelease.teluguTitle}</p>}
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono-tabular text-3xl font-bold text-[#FF1A1A]">{daysUntil}</span>
                <span className="text-xs text-white/60">days to go</span>
              </div>
              <Link
    to={`/movies/${nextRelease.slug}`}
    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#FF1A1A]"
  >
                <Ticket className="w-3.5 h-3.5" />
                View release details
              </Link>
            </div>}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 space-y-14">
        {
    /* Clear Missing Key / Error Alert */
  }
        {tmdb && (!tmdb.configured || tmdb.error) && <div className="rounded-xl bg-[#111115] border border-[#FF1A1A]/60 p-5 flex items-start gap-3.5">
            <AlertCircle className="w-5 h-5 text-[#FF1A1A] shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm text-white/80">
              <p className="font-display font-bold text-white">
                {tmdb.missingKey ? "TMDB API Key Missing on Server" : "TMDB Feed Notice"}
              </p>
              <p className="text-xs text-white/70 leading-relaxed">
                {tmdb.error || "Unable to load live TMDB Telugu movies right now."}
              </p>
              {tmdb.missingKey && <p className="text-xs text-white/55">
                  Configure <span className="font-mono-tabular text-white">TMDB_API_KEY</span> in{" "}
                  <span className="font-mono-tabular text-white">backend/.env</span> (ignored by Git) or Settings → Secrets, then click Refresh TMDB Feed. Displaying your local Telugu catalog as fallback.
                </p>}
            </div>
          </div>}

        {
    /* Now Showing */
  }
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div>
              <h2 className="font-display font-bold text-2xl md:text-3xl text-white">
                Now <span className="text-[#FF1A1A]">Showing</span>
              </h2>
              <p className="text-xs text-white/55 mt-1">
                {hasLiveTmdb ? "Recent Telugu theatrical releases in India via TMDB." : "Curated Telugu movies currently in IMOVIES theatres."}
              </p>
            </div>
            <TmdbAttribution cached={tmdb?.cached} />
          </div>

          {loading ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl skeleton" />)}
            </div> : nowShowing.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-8 text-center text-sm text-white/60">
              No Telugu movies listed in this category yet.
            </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {nowShowing.map((m) => <MovieCard key={m.id} movie={m} onPlayTrailer={(mv) => setTrailerMovie(mv)} />)}
            </div>}
        </section>

        {
    /* Popular with Genre Filter */
  }
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display font-bold text-2xl md:text-3xl text-white">Popular Telugu</h2>
              <p className="text-xs text-white/55 mt-1">Most popular Telugu cinema titles ordered by audience buzz.</p>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {genres.slice(0, 8).map((g) => <button
    key={g}
    type="button"
    onClick={() => setGenre(g)}
    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${genre === g ? "bg-[#FF1A1A] text-white" : "bg-[#111115] border border-white/10 text-white/70 hover:text-white"}`}
  >
                  {g}
                </button>)}
            </div>
          </div>

          {loading ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl skeleton" />)}
            </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {filteredPopular.map((m) => <MovieCard key={`pop-${m.id}`} movie={m} onPlayTrailer={(mv) => setTrailerMovie(mv)} />)}
            </div>}
        </section>

        {
    /* Upcoming Telugu */
  }
        <section>
          <div className="mb-6">
            <h2 className="font-display font-bold text-2xl md:text-3xl text-white">Upcoming Telugu Releases</h2>
            <p className="text-xs text-white/55 mt-1">Releasing soon in cinemas across India.</p>
          </div>
          {loading ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl skeleton" />)}
            </div> : upcoming.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-8 text-center text-sm text-white/60">
              No upcoming Telugu titles available right now.
            </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {upcoming.map((m) => <MovieCard key={`up-${m.id}`} movie={m} onPlayTrailer={(mv) => setTrailerMovie(mv)} />)}
            </div>}
        </section>

        <TmdbAttribution cached={tmdb?.cached} className="pt-4 border-t border-white/10" />
      </div>

      <TrailerModal
    open={Boolean(trailerMovie)}
    title={trailerMovie?.title || ""}
    youtubeKey={trailerMovie?.trailerYoutubeKey}
    onClose={() => setTrailerMovie(null)}
  />
    </div>;
}
export {
  TeluguMoviesPage
};
