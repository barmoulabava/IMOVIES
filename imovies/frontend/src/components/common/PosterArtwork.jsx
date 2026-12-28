import { useState } from "react";
import { Film } from "lucide-react";
function PosterArtwork({
  src,
  alt,
  title,
  language,
  className = "",
  aspect = "poster"
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#111115] text-center p-4 ${aspect === "backdrop" ? "aspect-video" : "aspect-[3/4]"} ${className}`}
      style={{
        backgroundImage: "radial-gradient(circle at 70% 25%, rgba(255,26,26,0.18), transparent 55%), linear-gradient(160deg, #17171d 0%, #050505 100%)"
      }}
    >
        <Film className="w-8 h-8 text-[#FF1A1A]/70 mb-2" />
        <p className="font-display font-bold text-white/90 text-sm line-clamp-2">{title}</p>
        {language && <span className="text-[11px] text-white/50 mt-1">{language}</span>}
      </div>;
  }
  return <img
    src={src}
    alt={alt}
    referrerPolicy="no-referrer"
    loading="lazy"
    onError={() => setFailed(true)}
    className={`object-cover ${aspect === "backdrop" ? "aspect-video" : "aspect-[3/4]"} ${className}`}
  />;
}
export {
  PosterArtwork
};
