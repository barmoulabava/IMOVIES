import { useState } from "react";
import { Info, Play, RotateCcw, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { PosterArtwork } from "../common/PosterArtwork";
import { isWeakDevice } from "../three/webglUtils";
import { resolveMoviePoster, resolveMovieTitle } from "../../utils/poster";
function MovieCard({ movie, onPlayTrailer }) {
  const { language } = useAuth();
  const prefersReduced = useReducedMotion();
  const flatMode = Boolean(prefersReduced) || isWeakDevice();
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const displayTitle = resolveMovieTitle(movie, language);
  const posterSrc = resolveMoviePoster(movie, language);
  return <div
    className="relative h-full min-h-[360px] perspective-1200"
    onMouseMove={(e) => {
      if (flatMode || flipped) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      setTilt({
        rx: -(py - 0.5) * 9,
        ry: (px - 0.5) * 9,
        gx: px * 100,
        gy: py * 100,
        active: true
      });
    }}
    onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })}
  >
      <div
    className="relative w-full h-full preserve-3d"
    style={flatMode ? void 0 : {
      transform: `rotateX(${flipped ? 0 : tilt.rx}deg) rotateY(${flipped ? 180 : tilt.ry}deg)`,
      transition: tilt.active && !flipped ? "transform 90ms ease-out" : "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)"
    }}
  >
        {
    /* FRONT FACE */
  }
        <div
    className={`group flex flex-col w-full h-full rounded-xl bg-[#111115] border border-white/10 overflow-hidden transition-all duration-200 hover:border-[#FF1A1A]/75 hover:shadow-[0_0_32px_rgba(255,26,26,0.24),0_12px_28px_rgba(201,0,0,0.2)] backface-hidden ${flatMode && flipped ? "hidden" : ""}`}
  >
          {
    /* Specular crimson glow following mouse */
  }
          {!flatMode && <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
    style={{
      background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,26,26,0.18), transparent 58%)`
    }}
  />}

          <Link to={`/movies/${movie.slug}`} className="block relative overflow-hidden aspect-[3/4]">
            <PosterArtwork
    src={posterSrc}
    alt={displayTitle}
    title={displayTitle}
    language={movie.languageLabel}
    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
  />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111115] via-transparent to-transparent opacity-90" />

            {movie.rating !== null && movie.rating > 0 && <div className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#050505]/85 border border-white/15 text-[11px] font-mono-tabular text-white">
                <Star className="w-3 h-3 text-[#FF1A1A] fill-[#FF1A1A]" />
                {movie.rating.toFixed(1)}
              </div>}

            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
              {onPlayTrailer && movie.trailerYoutubeKey && <button
    type="button"
    aria-label={`Play trailer for ${displayTitle}`}
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      onPlayTrailer(movie);
    }}
    className="w-8 h-8 rounded-full bg-[#050505]/85 border border-[#FF1A1A]/75 text-white flex items-center justify-center hover:bg-[#FF1A1A] transition-colors"
    title="Watch trailer"
  >
                  <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                </button>}
              <button
    type="button"
    aria-label={`Flip card to see details for ${displayTitle}`}
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
      setFlipped(true);
    }}
    className="w-8 h-8 rounded-full bg-[#050505]/85 border border-white/25 text-white/90 flex items-center justify-center hover:border-[#FF1A1A] hover:text-[#FF1A1A] transition-colors"
    title="Quick details"
  >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white/85">
              <span>{movie.languageLabel}</span>
              <span>{movie.certification}</span>
            </div>
          </Link>

          <div className="p-4 flex flex-col flex-1 relative z-10">
            <Link
    to={`/movies/${movie.slug}`}
    className="font-display font-bold text-white text-base leading-snug line-clamp-1 group-hover:text-[#FF1A1A] transition-colors"
  >
              {displayTitle}
            </Link>
            <p className="text-xs text-white/55 mt-1.5 line-clamp-1">
              {movie.genres.length > 0 ? movie.genres.slice(0, 2).join(" · ") : movie.languageLabel}
              <span aria-hidden="true"> · </span>
              {movie.releaseDate ? movie.releaseDate.slice(0, 4) : `${movie.durationMinutes}m`}
            </p>

            <div className="mt-auto pt-4 flex items-center gap-2">
              <Link
    to={`/movies/${movie.slug}`}
    className="flex-1 text-center py-2 px-3 rounded-lg border border-white/15 text-xs font-medium text-white/85 hover:border-white/40 hover:text-white transition-colors whitespace-nowrap"
  >
                Details
              </Link>
              {movie.bookable ? <Link
    to={`/movies/${movie.slug}#showtimes`}
    className="flex-1 btn-brand text-center py-2 px-3 rounded-lg text-xs font-semibold whitespace-nowrap"
  >
                  Book
                </Link> : <button
    type="button"
    onClick={() => setFlipped(true)}
    className="flex-1 text-center py-2 px-3 rounded-lg bg-white/5 text-xs font-medium text-white/70 hover:bg-[#FF1A1A]/15 hover:text-white transition-colors whitespace-nowrap"
  >
                  Preview
                </button>}
            </div>
          </div>
        </div>

        {
    /* BACK FACE (3D Flip Details) */
  }
        <div
    className={`${flatMode ? flipped ? "relative" : "hidden" : "absolute inset-0 rotate-y-180 backface-hidden"} flex flex-col justify-between rounded-xl bg-[#111115] border border-[#FF1A1A]/60 p-4 shadow-[0_0_28px_rgba(255,26,26,0.2)] overflow-hidden`}
  >
          <div className="space-y-2.5 overflow-y-auto no-scrollbar">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-white text-base leading-snug line-clamp-2">
                  {displayTitle}
                </h3>
                <p className="text-[11px] text-[#FF1A1A] font-medium mt-0.5">
                  {movie.languageLabel}
                  {movie.releaseDate ? ` · ${movie.releaseDate.slice(0, 4)}` : ""}
                  {movie.durationMinutes ? ` · ${movie.durationMinutes}m` : ""}
                </p>
              </div>
              <button
    type="button"
    aria-label="Flip card back"
    onClick={() => setFlipped(false)}
    className="w-7 h-7 rounded-full border border-white/20 text-white/80 flex items-center justify-center hover:border-[#FF1A1A] hover:text-white shrink-0"
    title="Back to poster"
  >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {movie.rating !== null && movie.rating > 0 && <p className="inline-flex items-center gap-1 text-xs font-mono-tabular text-white/90">
                <Star className="w-3.5 h-3.5 text-[#FF1A1A] fill-[#FF1A1A]" />
                {movie.rating.toFixed(1)} / 10 ({movie.ratingSource})
              </p>}

            <p className="text-xs text-white/75 leading-relaxed line-clamp-6">
              {movie.synopsis || "Open movie details to explore trailer, cast, and showtimes."}
            </p>

            {movie.director && movie.director !== "Not listed" && <p className="text-[11px] text-white/55">
                <span className="text-white/80 font-medium">Director:</span> {movie.director}
              </p>}

            {movie.cast.length > 0 && <p className="text-[11px] text-white/55 line-clamp-2">
                <span className="text-white/80 font-medium">Cast:</span>{" "}
                {movie.cast.slice(0, 4).map((c) => c.name).join(", ")}
              </p>}
          </div>

          <div className="pt-3 mt-2 border-t border-white/10 space-y-2">
            {onPlayTrailer && movie.trailerYoutubeKey && <button
    type="button"
    onClick={() => onPlayTrailer(movie)}
    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#FF1A1A]/60 text-xs font-semibold text-white hover:bg-[#FF1A1A]/15 transition-colors"
  >
                <Play className="w-3.5 h-3.5 fill-white" />
                Watch Trailer
              </button>}
            <Link
    to={`/movies/${movie.slug}`}
    className="w-full btn-brand block text-center py-2 px-3 rounded-lg text-xs font-semibold"
  >
              {movie.bookable ? "Book Tickets" : "Open Full Page"}
            </Link>
          </div>
        </div>
      </div>
    </div>;
}
export {
  MovieCard
};
