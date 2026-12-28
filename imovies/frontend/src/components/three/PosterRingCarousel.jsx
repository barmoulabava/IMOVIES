import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { PosterArtwork } from "../common/PosterArtwork";
import { isWeakDevice } from "./webglUtils";
import { resolveMoviePoster, resolveMovieTitle } from "../../utils/poster";
function PosterRingCarousel({ movies, subtitle }) {
  const { language } = useAuth();
  const prefersReduced = useReducedMotion();
  const flatMode = Boolean(prefersReduced) || isWeakDevice();
  const items = movies.slice(0, 8);
  const [angle, setAngle] = useState(0);
  const [paused, setPaused] = useState(false);
  const dragStartRef = useRef(null);
  const movedRef = useRef(false);
  useEffect(() => {
    setAngle(0);
  }, [language, items.length]);
  useEffect(() => {
    if (flatMode || paused || items.length < 3) return;
    const step2 = 360 / items.length;
    const id = window.setInterval(() => {
      setAngle((a) => a - step2);
    }, 5200);
    return () => window.clearInterval(id);
  }, [flatMode, paused, items.length]);
  if (items.length === 0) return null;
  if (flatMode || items.length < 3) {
    return <div className="py-10 max-w-[1440px] mx-auto px-4 md:px-8">
        <div className="mb-5">
          <h2 className="text-2xl md:text-3xl font-display font-bold text-white">
            Featured <span className="text-[#FF1A1A]">Showcase</span>
          </h2>
          <p className="text-sm text-white/55 mt-1">
            {subtitle || "Swipe horizontally to explore highlighted releases."}
          </p>
        </div>
        <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar">
          {items.map((movie) => {
      const title = resolveMovieTitle(movie, language);
      return <Link
        key={movie.id}
        to={`/movies/${movie.slug}`}
        className="snap-start shrink-0 w-[175px] sm:w-[195px] rounded-xl overflow-hidden border border-white/15 bg-[#111115] hover:border-[#FF1A1A] transition-colors"
      >
                <div className="aspect-[2/3] relative">
                  <PosterArtwork
        src={resolveMoviePoster(movie, language)}
        alt={title}
        title={title}
        language={movie.languageLabel}
        className="w-full h-full object-cover"
      />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black via-black/75 to-transparent">
                    <p className="font-display font-bold text-white text-sm truncate">{title}</p>
                    <p className="text-[11px] text-white/65 truncate">
                      {movie.languageLabel} · {movie.certification}
                    </p>
                  </div>
                </div>
              </Link>;
    })}
        </div>
      </div>;
  }
  const step = 360 / items.length;
  const radius = Math.min(350, Math.max(210, items.length * 44));
  return <div
    className="relative overflow-hidden py-10"
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
  >
      <div className="flex items-center justify-between max-w-6xl mx-auto px-4 md:px-6 mb-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-display font-bold text-white">
            3D <span className="text-[#FF1A1A]">Poster Ring</span>
          </h2>
          <p className="text-sm text-white/55 mt-1">
            {subtitle || "Drag left or right to spin through featured releases."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
    type="button"
    aria-label="Rotate carousel left"
    onClick={() => setAngle((a) => a + step)}
    className="w-10 h-10 rounded-full border border-white/15 bg-[#111115] text-white flex items-center justify-center hover:border-[#FF1A1A] transition-colors"
  >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
    type="button"
    aria-label="Rotate carousel right"
    onClick={() => setAngle((a) => a - step)}
    className="w-10 h-10 rounded-full border border-white/15 bg-[#111115] text-white flex items-center justify-center hover:border-[#FF1A1A] transition-colors"
  >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
    className="relative h-[320px] md:h-[370px] flex items-center justify-center select-none cursor-grab active:cursor-grabbing touch-pan-y"
    style={{ perspective: "1250px" }}
    onPointerDown={(e) => {
      movedRef.current = false;
      setPaused(true);
      dragStartRef.current = { x: e.clientX, startAngle: angle };
    }}
    onPointerMove={(e) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      if (Math.abs(dx) > 6) movedRef.current = true;
      setAngle(dragStartRef.current.startAngle + dx * 0.28);
    }}
    onPointerUp={() => {
      dragStartRef.current = null;
      setPaused(false);
    }}
    onPointerCancel={() => {
      dragStartRef.current = null;
      setPaused(false);
    }}
  >
        <div
    className="relative w-[170px] md:w-[198px] h-[250px] md:h-[285px]"
    style={{
      transformStyle: "preserve-3d",
      transform: `translateZ(-${radius}px) rotateY(${angle}deg)`,
      transition: dragStartRef.current ? "none" : "transform 650ms cubic-bezier(0.22, 1, 0.36, 1)"
    }}
  >
          {items.map((movie, idx) => {
    const rot = idx * step;
    const title = resolveMovieTitle(movie, language);
    return <Link
      key={movie.id}
      to={`/movies/${movie.slug}`}
      onClick={(e) => {
        if (movedRef.current) e.preventDefault();
      }}
      className="group absolute inset-0 rounded-xl overflow-hidden border border-white/15 bg-[#111115] hover:border-[#FF1A1A] hover:shadow-[0_0_36px_rgba(255,26,26,0.3)] transition-all shadow-2xl"
      style={{
        transform: `rotateY(${rot}deg) translateZ(${radius}px)`
      }}
      draggable={false}
    >
                <PosterArtwork
      src={resolveMoviePoster(movie, language)}
      alt={title}
      title={title}
      language={movie.languageLabel}
      className="w-full h-full object-cover"
    />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black via-black/75 to-transparent">
                  <p className="font-display font-bold text-white text-sm truncate">{title}</p>
                  <p className="text-[11px] text-white/65 truncate">
                    {movie.languageLabel} · {movie.certification}
                  </p>
                </div>
              </Link>;
  })}
        </div>
      </div>
    </div>;
}
export {
  PosterRingCarousel
};
