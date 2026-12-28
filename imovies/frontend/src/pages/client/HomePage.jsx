import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  Film,
  Heart,
  MapPin,
  Play,
  RotateCcw,
  Ticket,
  Volume2,
  VolumeX
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import {
  LANGUAGE_OPTIONS
} from "../../utils/languages";
import { MovieCard } from "../../components/movie/MovieCard";
import { TrailerModal } from "../../components/movie/TrailerModal";
import { PosterRingCarousel } from "../../components/three/PosterRingCarousel";
import { IntroFlythrough } from "../../components/three/IntroFlythrough";
import { TheatreHall3D } from "../../components/three/TheatreHall3D";
import { TmdbAttribution } from "../../components/common/TmdbAttribution";
import { HeroAtmosphere } from "../../components/common/HeroAtmosphere";
import { isWeakDevice } from "../../components/three/webglUtils";
import { resolveMovieTitle } from "../../utils/poster";
import { RecommendedSection } from "../../components/movie/RecommendedSection";
function interleaveByLanguage(list) {
  const buckets = /* @__PURE__ */ new Map();
  for (const m of list) {
    if (!buckets.has(m.originalLanguage)) buckets.set(m.originalLanguage, []);
    buckets.get(m.originalLanguage).push(m);
  }
  const order = ["en", "hi", "te", "ta", "ml", "kn"];
  const keys = order.filter((k) => buckets.has(k));
  const out = [];
  let idx = 0;
  let pushed = true;
  while (pushed) {
    pushed = false;
    for (const k of keys) {
      const b = buckets.get(k);
      if (idx < b.length) {
        out.push(b[idx]);
        pushed = true;
      }
    }
    idx += 1;
  }
  return out;
}
function HomePage() {
  const { user, language, setLanguage } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const flatMode = Boolean(prefersReduced) || isWeakDevice();
  const [localMovies, setLocalMovies] = useState([]);
  const [tmdbCatalog, setTmdbCatalog] = useState(null);
  const [loadingLocal, setLoadingLocal] = useState(true);
  const [loadingLang, setLoadingLang] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [heroMuted, setHeroMuted] = useState(true);
  const [trailerMovie, setTrailerMovie] = useState(null);
  const [favSet, setFavSet] = useState(/* @__PURE__ */ new Set());
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    try {
      return !sessionStorage.getItem("imovies_intro_seen");
    } catch {
      return false;
    }
  });
  useEffect(() => {
    let active = true;
    api.get("/movies").then((all) => {
      if (!active) return;
      setLocalMovies(all || []);
    }).catch(() => {
    }).finally(() => {
      if (active) setLoadingLocal(false);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    setLoadingLang(true);
    setSlideIdx(0);
    api.get(`/tmdb/catalog?lang=${encodeURIComponent(language)}`).then((res) => {
      if (!active) return;
      setTmdbCatalog(res);
    }).catch(() => {
      if (!active) return;
      setTmdbCatalog(null);
    }).finally(() => {
      if (active) setLoadingLang(false);
    });
    return () => {
      active = false;
    };
  }, [language]);
  useEffect(() => {
    if (!user) return;
    api.get("/favourites").then((list) => setFavSet(new Set((list || []).map((m) => m.id)))).catch(() => {
    });
  }, [user]);
  const activeLangOption = LANGUAGE_OPTIONS.find((o) => o.code === language) || LANGUAGE_OPTIONS[0];
  const hasLiveTmdb = Boolean(
    tmdbCatalog?.configured && !tmdbCatalog.error && tmdbCatalog.language === language
  );
  const filteredLocal = useMemo(() => {
    if (language === "all") return localMovies;
    return localMovies.filter((m) => m.originalLanguage === language);
  }, [localMovies, language]);
  const nowShowing = useMemo(() => {
    if (hasLiveTmdb && tmdbCatalog.nowShowing.length > 0) {
      return tmdbCatalog.nowShowing;
    }
    const list = filteredLocal.filter((m) => m.status === "NOW_SHOWING");
    return language === "all" ? interleaveByLanguage(list) : list;
  }, [hasLiveTmdb, tmdbCatalog, filteredLocal, language]);
  const trending = useMemo(() => {
    if (hasLiveTmdb && tmdbCatalog.trending.length > 0) {
      return tmdbCatalog.trending;
    }
    const list = filteredLocal.filter((m) => m.trending || m.popular);
    const base = list.length > 0 ? list : filteredLocal;
    return language === "all" ? interleaveByLanguage(base) : base;
  }, [hasLiveTmdb, tmdbCatalog, filteredLocal, language]);
  const upcoming = useMemo(() => {
    if (hasLiveTmdb && tmdbCatalog.upcoming.length > 0) {
      return tmdbCatalog.upcoming;
    }
    const list = filteredLocal.filter((m) => m.status === "COMING_SOON");
    return language === "all" ? interleaveByLanguage(list) : list;
  }, [hasLiveTmdb, tmdbCatalog, filteredLocal, language]);
  const heroSlides = useMemo(() => {
    if (hasLiveTmdb && tmdbCatalog.hero.length > 0) {
      return tmdbCatalog.hero.slice(0, 6);
    }
    const candidates = filteredLocal.filter((m) => Boolean(m.backdropUrl));
    if (candidates.length === 0) return [];
    const ordered = language === "all" ? interleaveByLanguage(candidates) : candidates;
    return ordered.slice(0, 6);
  }, [hasLiveTmdb, tmdbCatalog, filteredLocal, language]);
  const carouselMovies = useMemo(() => {
    const merged = [...heroSlides, ...nowShowing, ...trending];
    const seen = /* @__PURE__ */ new Set();
    return merged.filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [heroSlides, nowShowing, trending]);
  useEffect(() => {
    if (heroSlides.length <= 1 || flatMode) return;
    const timer = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % heroSlides.length);
    }, 8e3);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, flatMode]);
  const currentHero = heroSlides[slideIdx % Math.max(1, heroSlides.length)];
  const heroTrailerKey = currentHero?.trailerYoutubeKey;
  const showAmbientTrailer = Boolean(heroTrailerKey && !flatMode);
  const noMoviesFound = !loadingLocal && !loadingLang && nowShowing.length === 0 && trending.length === 0 && upcoming.length === 0;
  const toggleHeroFav = async () => {
    if (!currentHero) return;
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post("/favourites/toggle", {
        movieId: currentHero.id
      });
      setFavSet((prev) => {
        const next = new Set(prev);
        if (res.isFavourite) next.add(currentHero.id);
        else next.delete(currentHero.id);
        return next;
      });
    } catch {
    }
  };
  const finishIntro = () => {
    try {
      sessionStorage.setItem("imovies_intro_seen", "1");
    } catch {
    }
    setShowIntro(false);
  };
  const revealMotion = flatMode ? {} : {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
  };
  const handleSelectLanguage = (code) => {
    if (code === language) return;
    setLanguage(code);
  };
  const hallBackdrops = useMemo(
    () => Array.from(
      new Set(
        [...heroSlides, ...nowShowing, ...localMovies].map((m) => m.backdropUrl).filter((u) => Boolean(u))
      )
    ).slice(0, 8),
    [heroSlides, nowShowing, localMovies]
  );
  return <div className="min-h-screen bg-[#050505]">
      {showIntro && <IntroFlythrough
    backdropUrl={currentHero?.backdropUrl || localMovies[0]?.backdropUrl}
    backdropUrls={hallBackdrops}
    onFinish={finishIntro}
  />}

      {
    /* Full-Screen Cinematic Hero with Depth Parallax, Light Beams, Floating Particles & Muted Trailer */
  }
      <section
    className="relative min-h-[100svh] flex items-center overflow-hidden pt-20"
    onMouseMove={(e) => {
      if (flatMode) return;
      const x = (e.clientX / window.innerWidth - 0.5) * 22;
      const y = (e.clientY / window.innerHeight - 0.5) * 14;
      setParallax({ x, y });
    }}
  >
        <AnimatePresence mode="wait">
          {currentHero && <motion.div
    key={`${language}-${currentHero.id}`}
    initial={{ opacity: 0.15, scale: 1.04 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0.15 }}
    transition={{ duration: flatMode ? 0 : 0.75, ease: [0.16, 1, 0.3, 1] }}
    className="absolute inset-0 overflow-hidden"
    style={flatMode ? void 0 : {
      transform: `translate3d(${-parallax.x * 0.55}px, ${-parallax.y * 0.35}px, 0) scale(1.05)`
    }}
  >
              <img
    src={currentHero.backdropUrl}
    alt={currentHero.title}
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover object-right md:object-center"
  />

              {showAmbientTrailer && <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-55">
                  <iframe
    key={`${heroTrailerKey}-${heroMuted ? "m" : "u"}`}
    title={`${currentHero.title} trailer preview`}
    src={`https://www.youtube-nocookie.com/embed/${heroTrailerKey}?autoplay=1&mute=${heroMuted ? 1 : 0}&loop=1&playlist=${heroTrailerKey}&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`}
    allow="autoplay; encrypted-media"
    className="w-[140vw] h-[140vh] min-w-full min-h-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-0"
  />
                </div>}
            </motion.div>}
        </AnimatePresence>

        {
    /* Atmospheric cinema projector beams + floating dust particles */
  }
        <HeroAtmosphere />

        {
    /* Measured left-to-right obsidian gradient scrim */
  }
        <div
    className="absolute inset-0 pointer-events-none"
    style={{
      background: "linear-gradient(90deg, #050505 0%, rgba(5,5,5,0.92) 34%, rgba(5,5,5,0.48) 66%, rgba(5,5,5,0.22) 100%)"
    }}
  />
        <div
    className="absolute inset-x-0 bottom-0 h-48 pointer-events-none"
    style={{ background: "linear-gradient(to top, #050505 0%, transparent 100%)" }}
  />

        {
    /* Hero Foreground Copy (with subtle opposite depth parallax) */
  }
        <div
    className="relative z-10 max-w-[1440px] w-full mx-auto px-4 md:px-10 py-16"
    style={flatMode ? void 0 : {
      transform: `translate3d(${parallax.x * 0.16}px, ${parallax.y * 0.12}px, 0)`
    }}
  >
          <div className="max-w-2xl">
            <h1 className="font-display font-bold text-white leading-[1.06] tracking-tight text-[clamp(2.5rem,5.2vw,4.6rem)]">
              Unlimited <span className="text-[#FF1A1A]">Movies</span>
              <br />
              &amp; 3D Halls
            </h1>

            {currentHero ? <AnimatePresence mode="wait">
                <motion.div
    key={`${language}-${currentHero.id}-copy`}
    initial={flatMode ? void 0 : { opacity: 0, y: 12 }}
    animate={flatMode ? void 0 : { opacity: 1, y: 0 }}
    exit={flatMode ? void 0 : { opacity: 0, y: -8 }}
    transition={{ duration: 0.35 }}
    className="mt-6 space-y-3"
  >
                  <p className="text-xs tracking-[0.14em] text-white/65">
                    {currentHero.formats.join(" / ")}
                    <span aria-hidden="true"> · </span>
                    {currentHero.certification}
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#FF1A1A] font-semibold">{currentHero.languageLabel}</span>
                  </p>

                  <h2 className="font-display font-bold text-2xl md:text-3xl text-white">
                    {resolveMovieTitle(currentHero, language)}
                  </h2>

                  <p className="text-sm text-white/70">
                    {currentHero.genres.length > 0 ? `${currentHero.genres.join(" · ")} · ` : ""}
                    {currentHero.releaseDate ? currentHero.releaseDate.slice(0, 4) : "Latest"}
                    <span aria-hidden="true"> · </span>
                    {Math.floor(currentHero.durationMinutes / 60)}h {currentHero.durationMinutes % 60}m
                  </p>

                  <p className="text-sm md:text-base text-white/65 max-w-xl line-clamp-2 leading-relaxed">
                    {currentHero.synopsis}
                  </p>

                  {
    /* Primary Hero Controls */
  }
                  <div className="pt-4 flex flex-wrap items-center gap-3.5">
                    <button
    type="button"
    aria-label="Play trailer"
    onClick={() => setTrailerMovie(currentHero)}
    className="w-12 h-12 rounded-full btn-brand flex items-center justify-center shrink-0"
    title="Play trailer"
  >
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </button>

                    {showAmbientTrailer && <button
    type="button"
    aria-label={heroMuted ? "Unmute background trailer" : "Mute background trailer"}
    onClick={() => setHeroMuted((m) => !m)}
    className="w-12 h-12 rounded-full border border-white/25 bg-[#111115]/80 text-white flex items-center justify-center hover:border-[#FF1A1A] transition-colors shrink-0"
    title={heroMuted ? "Unmute trailer" : "Mute trailer"}
  >
                        {heroMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#FF1A1A]" />}
                      </button>}

                    <button
    type="button"
    aria-label="Add to favourites"
    onClick={() => void toggleHeroFav()}
    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border transition-colors ${favSet.has(currentHero.id) ? "bg-[#FF1A1A] border-[#FF1A1A] text-white" : "bg-[#C90000]/85 border-[#FF1A1A]/60 text-white hover:bg-[#FF1A1A]"}`}
    title="Add to favourites"
  >
                      <Heart className={`w-5 h-5 ${favSet.has(currentHero.id) ? "fill-white" : ""}`} />
                    </button>

                    <Link
    to={currentHero.bookable ? `/movies/${currentHero.slug}#showtimes` : `/movies/${currentHero.slug}`}
    className="btn-brand inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold whitespace-nowrap"
  >
                      <Ticket className="w-4 h-4" />
                      <span>{currentHero.bookable ? "Book Tickets" : "Explore Film"}</span>
                    </Link>

                    <Link
    to="/theatres?nearby=1"
    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/20 bg-[#111115]/70 text-sm font-medium text-white hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
  >
                      <MapPin className="w-4 h-4 text-[#FF1A1A]" />
                      <span>Theatres Near Me</span>
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence> : loadingLocal || loadingLang ? <div className="mt-6 space-y-3">
                <div className="h-6 w-48 skeleton rounded" />
                <div className="h-10 w-80 skeleton rounded" />
                <div className="h-16 w-full max-w-lg skeleton rounded" />
              </div> : <div className="mt-6 space-y-3">
                <p className="text-sm text-white/70">
                  No featured {activeLangOption.label} banner right now. Try switching to All languages to browse every film.
                </p>
                <button
    type="button"
    onClick={() => handleSelectLanguage("all")}
    className="btn-brand px-5 py-2.5 rounded-lg text-sm font-semibold"
  >
                  Show All Languages
                </button>
              </div>}
          </div>
        </div>

        {
    /* Bottom slide dashes, Replay 3D Intro & scroll indicator */
  }
        <div className="absolute bottom-7 inset-x-0 z-10 max-w-[1440px] mx-auto px-4 md:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {heroSlides.map((item, idx) => <button
    key={item.id}
    type="button"
    aria-label={`Show featured movie ${idx + 1}: ${item.title} (${item.languageLabel})`}
    onClick={() => setSlideIdx(idx)}
    className={`h-1 rounded-full transition-all duration-300 ${idx === slideIdx % Math.max(1, heroSlides.length) ? "w-10 bg-[#FF1A1A]" : "w-5 bg-white/30 hover:bg-white/60"}`}
  />)}
          </div>

          <div className="flex items-center gap-5">
            <button
    type="button"
    onClick={() => setShowIntro(true)}
    className="hidden sm:inline-flex items-center gap-1.5 text-xs text-white/55 hover:text-[#FF1A1A] transition-colors"
  >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>3D Intro</span>
            </button>

            <a
    href="#language-explorer"
    className="hidden sm:inline-flex items-center gap-1.5 text-xs text-white/55 hover:text-white transition-colors"
  >
              <span>Scroll to explore</span>
              <ChevronDown className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {
    /* ANIMATED ALL-LANGUAGES BAR */
  }
      <section
    id="language-explorer"
    className="sticky top-16 z-30 border-y border-white/10 bg-[#050505]/92 backdrop-blur-md"
  >
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-3 flex items-center justify-between gap-4">
          <div
    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
    role="tablist"
    aria-label="Filter movies by language"
  >
            {LANGUAGE_OPTIONS.map((opt) => {
    const active = opt.code === language;
    return <button
      key={opt.code}
      role="tab"
      aria-selected={active}
      type="button"
      onClick={() => handleSelectLanguage(opt.code)}
      className={`relative px-4 py-2 rounded-lg text-xs md:text-sm font-semibold whitespace-nowrap transition-colors ${active ? "text-white" : "text-white/60 hover:text-white"}`}
    >
                  {active && <motion.span
      layoutId={flatMode ? void 0 : "homeLanguagePill"}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="absolute inset-0 rounded-lg bg-[#FF1A1A] shadow-[0_0_22px_rgba(255,26,26,0.35)]"
    />}
                  <span className="relative z-10">{opt.label}</span>
                </button>;
  })}
          </div>

          <Link
    to={language === "te" ? "/telugu-movies" : language === "all" ? "/movies" : `/movies?language=${language}`}
    className="hidden md:inline-block text-xs font-medium text-[#FF1A1A] hover:underline whitespace-nowrap shrink-0"
  >
            {language === "all" ? "Browse full catalog" : `View all ${activeLangOption.label}`}
          </Link>
        </div>
      </section>

      {
    /* Missing TMDB Key Notice */
  }
      {tmdbCatalog && !tmdbCatalog.configured && <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-8">
          <div className="rounded-xl bg-[#111115] border border-[#C90000]/60 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#FF1A1A] shrink-0 mt-0.5" />
            <div className="text-xs text-white/75 leading-relaxed">
              <p className="font-display font-semibold text-white text-sm">
                TMDB live multi-language feed needs TMDB_API_KEY
              </p>
              <p className="mt-0.5">
                {tmdbCatalog.error || "Add TMDB_API_KEY in backend/.env (kept out of Git) or Settings → Secrets to load live TMDB posters and trailers in every language."}{" "}
                Showing your curated local catalog filtered by <strong className="text-white">{activeLangOption.label}</strong>.
              </p>
            </div>
          </div>
        </div>}

      {
    /* Friendly Empty State when no movies match chosen language */
  }
      {noMoviesFound ? <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-20 text-center">
          <div className="max-w-md mx-auto rounded-2xl bg-[#111115] border border-white/10 p-10 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#FF1A1A]/15 border border-[#FF1A1A]/40 flex items-center justify-center">
              <Film className="w-6 h-6 text-[#FF1A1A]" />
            </div>
            <h2 className="font-display font-bold text-2xl text-white">
              No {activeLangOption.label} movies found yet
            </h2>
            <p className="text-sm text-white/60 leading-relaxed">
              We couldn&apos;t find active {activeLangOption.label} titles in the current feed. Switch back to All languages to explore every release.
            </p>
            <button
    type="button"
    onClick={() => handleSelectLanguage("all")}
    className="btn-brand px-6 py-2.5 rounded-lg text-sm font-semibold"
  >
              Show All Languages
            </button>
          </div>
        </section> : <AnimatePresence mode="wait">
          <motion.div
    key={language}
    initial={flatMode ? void 0 : { opacity: 0, y: 14 }}
    animate={flatMode ? void 0 : { opacity: 1, y: 0 }}
    exit={flatMode ? void 0 : { opacity: 0, y: -10 }}
    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
  >
            {
    /* Interactive 3D Theatre Hall Showcase */
  }
            <section id="hall-3d" className="max-w-[1440px] mx-auto px-4 md:px-8 pt-12 pb-2">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#050505] h-[360px] sm:h-[460px] lg:h-[560px]">
                <TheatreHall3D
    mode="ambient"
    backdropUrl={currentHero?.backdropUrl || localMovies[0]?.backdropUrl}
    backdropUrls={hallBackdrops}
    movieTitle={currentHero?.title || "IMOVIES 3D HALL"}
  />
                {
    /* Minimal non-occluding top-left & bottom-right edge overlays (no backdrop-blur over WebGL) */
  }
                <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 to-transparent" />
                <div className="pointer-events-none absolute top-4 left-5 md:top-6 md:left-7">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FF1A1A]">
                    Interactive 3D Auditorium
                  </p>
                  <h2 className="font-display font-bold text-xl md:text-2xl text-white mt-0.5">
                    Step Inside the 3D Hall
                  </h2>
                </div>
                <div className="absolute bottom-4 right-5 md:bottom-6 md:right-7 flex items-center gap-3">
                  <Link
    to="/theatres"
    className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
  >
                    Explore Theatres
                  </Link>
                </div>
              </div>
            </section>

            {
    /* Now Showing */
  }
            <motion.section {...revealMotion} id="now-showing" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
                <div>
                  <h2 className="text-2xl md:text-3xl font-display font-bold text-white">
                    Now <span className="text-[#FF1A1A]">Showing</span>
                    {language !== "all" ? ` · ${activeLangOption.label}` : ""}
                  </h2>
                  <p className="text-sm text-white/55 mt-1">
                    {language === "all" ? "Latest theatrical releases across English, Hindi, Telugu, Tamil, Malayalam & Kannada." : `Showing ${activeLangOption.label} theatrical releases with localized posters where available.`}
                  </p>
                </div>
                <Link
    to={language === "all" ? "/movies?status=NOW_SHOWING" : `/movies?status=NOW_SHOWING&language=${language}`}
    className="text-sm text-[#FF1A1A] hover:underline whitespace-nowrap"
  >
                  View all
                </Link>
              </div>

              {loadingLocal || loadingLang ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                  {Array.from({ length: 5 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl skeleton" />)}
                </div> : nowShowing.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-8 text-center text-sm text-white/60">
                  No {activeLangOption.label} titles currently in Now Showing.
                </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                  {nowShowing.slice(0, 10).map((movie) => <MovieCard key={`ns-${movie.id}`} movie={movie} onPlayTrailer={(m) => setTrailerMovie(m)} />)}
                </div>}
            </motion.section>

            {
    /* Draggable Curved 3D Poster Carousel */
  }
            {carouselMovies.length > 0 && <motion.section {...revealMotion} className="border-y border-white/10 bg-[#111115]/40">
                <PosterRingCarousel
    movies={carouselMovies}
    subtitle={language === "all" ? "Drag left or right to spin through featured films across all languages." : `Drag left or right to spin through featured ${activeLangOption.label} films.`}
  />
              </motion.section>}

            {
    /* Personalized Recommendations */
  }
            <RecommendedSection onPlayTrailer={(m) => setTrailerMovie(m)} />

            {
    /* Trending */
  }
            {trending.length > 0 && <motion.section {...revealMotion} id="trending" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
                  <div>
                    <h2 className="text-2xl md:text-3xl font-display font-bold text-white">
                      Trending <span className="text-[#FF1A1A]">Now</span>
                      {language !== "all" ? ` · ${activeLangOption.label}` : ""}
                    </h2>
                    <p className="text-sm text-white/55 mt-1">
                      Tilt, glow, or tap the info icon on any card to flip it for synopsis, cast &amp; trailer.
                    </p>
                  </div>
                  <Link
    to={language === "all" ? "/movies" : `/movies?language=${language}`}
    className="text-sm text-[#FF1A1A] hover:underline whitespace-nowrap"
  >
                    Explore all
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                  {trending.slice(0, 10).map((movie) => <MovieCard key={`tr-${movie.id}`} movie={movie} onPlayTrailer={(m) => setTrailerMovie(m)} />)}
                </div>
              </motion.section>}

            {
    /* Upcoming Releases */
  }
            <motion.section {...revealMotion} id="upcoming" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
                <div>
                  <h2 className="text-2xl md:text-3xl font-display font-bold text-white">
                    Upcoming <span className="text-[#FF1A1A]">Releases</span>
                    {language !== "all" ? ` · ${activeLangOption.label}` : ""}
                  </h2>
                  <p className="text-sm text-white/55 mt-1">
                    {language === "all" ? "Releasing soon in cinemas across India." : `Upcoming ${activeLangOption.label} films coming to theatres.`}
                  </p>
                </div>
                <Link
    to={language === "all" ? "/upcoming" : `/upcoming?language=${language}`}
    className="text-sm text-[#FF1A1A] hover:underline whitespace-nowrap"
  >
                  View upcoming
                </Link>
              </div>
              {upcoming.length === 0 ? <div className="rounded-xl bg-[#111115] border border-white/10 p-8 text-center text-sm text-white/60">
                  No upcoming {activeLangOption.label} releases listed right now.
                </div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                  {upcoming.slice(0, 10).map((movie) => <MovieCard key={`up-${movie.id}`} movie={movie} onPlayTrailer={(m) => setTrailerMovie(m)} />)}
                </div>}

              <TmdbAttribution cached={tmdbCatalog?.cached} className="mt-10 pt-6 border-t border-white/10" />
            </motion.section>
          </motion.div>
        </AnimatePresence>}

      <TrailerModal
    open={Boolean(trailerMovie)}
    title={trailerMovie?.title || ""}
    youtubeKey={trailerMovie?.trailerYoutubeKey}
    onClose={() => setTrailerMovie(null)}
  />
    </div>;
}
export {
  HomePage
};
