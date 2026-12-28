import { X } from "lucide-react";
import { useEffect } from "react";
function TrailerModal({ open, title, youtubeKey, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div
    className="fixed inset-0 z-[90] bg-black/85 flex items-center justify-center p-4"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
    aria-label={`${title} trailer`}
  >
      <div
    className="w-full max-w-4xl rounded-2xl bg-[#111115] border border-white/15 overflow-hidden shadow-2xl"
    onClick={(e) => e.stopPropagation()}
  >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h3 className="font-display font-bold text-white text-base">{title} — Official Trailer</h3>
          <button
    type="button"
    aria-label="Close trailer"
    onClick={onClose}
    className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10"
  >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="aspect-video bg-[#050505] flex items-center justify-center">
          {youtubeKey ? <iframe
    className="w-full h-full"
    src={`https://www.youtube.com/embed/${encodeURIComponent(youtubeKey)}?autoplay=1&rel=0`}
    title={`${title} trailer`}
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
    allowFullScreen
  /> : <div className="text-center p-8">
              <p className="font-display font-semibold text-white">Trailer preview unavailable</p>
              <p className="text-sm text-white/55 mt-1">
                Configure TMDB sync or add a YouTube trailer key in the Admin Panel to stream this trailer.
              </p>
            </div>}
        </div>
      </div>
    </div>;
}
export {
  TrailerModal
};
