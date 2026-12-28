import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../services/api";
import { MovieCard } from "../../components/movie/MovieCard";
const LANGUAGES = [
  { code: "all", label: "All Languages" },
  { code: "te", label: "Telugu" },
  { code: "hi", label: "Hindi" },
  { code: "en", label: "English" },
  { code: "ta", label: "Tamil" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" }
];
const GENRES = ["all", "Action", "Drama", "Thriller", "Sci-Fi", "Mystery", "Historical", "Crime", "Adventure"];
function MoviesPage({ defaultStatus = "ALL" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [language, setLanguage] = useState(searchParams.get("language") || "all");
  const [genre, setGenre] = useState(searchParams.get("genre") || "all");
  const [status, setStatus] = useState(searchParams.get("status") || defaultStatus);
  const [format, setFormat] = useState(searchParams.get("format") || "ALL");
  const [sort, setSort] = useState("popular");
  useEffect(() => {
    setStatus(searchParams.get("status") || defaultStatus);
  }, [defaultStatus, searchParams]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (language !== "all") params.set("language", language);
    if (genre !== "all") params.set("genre", genre);
    if (status !== "ALL") params.set("status", status);
    if (format !== "ALL") params.set("format", format);
    params.set("sort", sort);
    api.get(`/movies?${params.toString()}`).then((res) => {
      if (active) setMovies(res || []);
    }).catch(() => {
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [q, language, genre, status, format, sort]);
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 max-w-[1440px] mx-auto px-4 md:px-8">
      <div className="mb-8">
        <h1 className="font-display font-bold text-3xl md:text-4xl text-white">
          {defaultStatus === "COMING_SOON" ? "Upcoming Releases" : "Explore Movies"}
        </h1>
        <p className="text-sm text-white/60 mt-2">
          Filter across Telugu, Hindi, Tamil, Malayalam, Kannada, and English releases.
        </p>
      </div>

      {
    /* Filter Toolbar */
  }
      <div className="rounded-xl bg-[#111115] border border-white/10 p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
    type="text"
    value={q}
    onChange={(e) => {
      setQ(e.target.value);
      const next = new URLSearchParams(searchParams);
      if (e.target.value) next.set("q", e.target.value);
      else next.delete("q");
      setSearchParams(next, { replace: true });
    }}
    placeholder="Search title, Telugu name, director..."
    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#050505] border border-white/10 text-sm text-white placeholder:text-white/40 focus:border-[#FF1A1A] focus:outline-none"
  />
        </div>

        <select
    value={language}
    onChange={(e) => setLanguage(e.target.value)}
    className="px-3 py-2.5 rounded-lg bg-[#050505] border border-white/10 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  >
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>

        <select
    value={genre}
    onChange={(e) => setGenre(e.target.value)}
    className="px-3 py-2.5 rounded-lg bg-[#050505] border border-white/10 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  >
          {GENRES.map((g) => <option key={g} value={g}>{g === "all" ? "All Genres" : g}</option>)}
        </select>

        <select
    value={format}
    onChange={(e) => setFormat(e.target.value)}
    className="px-3 py-2.5 rounded-lg bg-[#050505] border border-white/10 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  >
          <option value="ALL">All Formats</option>
          <option value="2D">2D</option>
          <option value="3D">3D</option>
          <option value="IMAX 3D">IMAX 3D</option>
          <option value="4DX">4DX</option>
        </select>

        <select
    value={sort}
    onChange={(e) => setSort(e.target.value)}
    className="px-3 py-2.5 rounded-lg bg-[#050505] border border-white/10 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  >
          <option value="popular">Sort: Popular</option>
          <option value="release">Sort: Release Date</option>
          <option value="title">Sort: Title</option>
          <option value="duration">Sort: Duration</option>
        </select>
      </div>

      {
    /* Status tabs */
  }
      {defaultStatus === "ALL" && <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
          {[
    { id: "ALL", label: "All Titles" },
    { id: "NOW_SHOWING", label: "Now Showing" },
    { id: "COMING_SOON", label: "Coming Soon" }
  ].map((tab) => <button
    key={tab.id}
    type="button"
    onClick={() => setStatus(tab.id)}
    className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${status === tab.id ? "bg-[#FF1A1A] text-white" : "bg-[#111115] border border-white/10 text-white/70 hover:text-white"}`}
  >
              {tab.label}
            </button>)}
        </div>}

      {loading ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {Array.from({ length: 10 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl skeleton" />)}
        </div> : movies.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-12 text-center">
          <p className="font-display font-semibold text-white text-lg">No matching movies found</p>
          <p className="text-sm text-white/55 mt-1">Try adjusting your language, genre, or search filter.</p>
          <button
    type="button"
    onClick={() => {
      setQ("");
      setLanguage("all");
      setGenre("all");
      setFormat("ALL");
      setStatus("ALL");
    }}
    className="btn-brand mt-5 px-5 py-2.5 rounded-lg text-xs font-semibold"
  >
            Reset Filters
          </button>
        </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {movies.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>}
    </div>;
}
export {
  MoviesPage
};
