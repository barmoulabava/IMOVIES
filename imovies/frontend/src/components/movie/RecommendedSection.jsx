import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { MovieCard } from "./MovieCard";
function RecommendedSection({ onPlayTrailer }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    api.get("/recommendations?limit=5").then((res) => {
      if (active && res?.movies?.length) setData(res);
    }).catch(() => {
    });
    return () => {
      active = false;
    };
  }, [user]);
  if (!data || data.movies.length === 0) return null;
  const basisParts = [...data.basis.topGenres.slice(0, 2), ...data.basis.topLanguages.slice(0, 1)];
  return <section id="recommended" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
        <div>
          <h2 className="text-2xl md:text-3xl font-display font-bold text-white inline-flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#FF1A1A]" />
            <span>
              {data.personalized ? "Recommended " : "Picked "}
              <span className="text-[#FF1A1A]">For You</span>
            </span>
          </h2>
          <p className="text-sm text-white/55 mt-1">
            {data.personalized ? `Tailored from your ${data.basis.bookingCount} booking${data.basis.bookingCount === 1 ? "" : "s"} & ${data.basis.favouriteCount} saved title${data.basis.favouriteCount === 1 ? "" : "s"}${basisParts.length ? ` · ${basisParts.join(", ")}` : ""}.` : user ? "Book a movie or add favourites to unlock personalized genre & language recommendations." : "Sign in to get personalized recommendations based on your bookings, genres & languages."}
          </p>
        </div>
        <Link to="/movies" className="text-sm text-[#FF1A1A] hover:underline whitespace-nowrap">
          Browse catalog
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
        {data.movies.map((movie) => <div key={`rec-${movie.id}`} className="flex flex-col gap-2">
            <MovieCard movie={movie} onPlayTrailer={onPlayTrailer} />
            {movie.recommendationReason && <p className="text-[11px] text-white/55 truncate px-0.5">
                {movie.recommendationReason}
              </p>}
          </div>)}
      </div>
    </section>;
}
export {
  RecommendedSection
};
