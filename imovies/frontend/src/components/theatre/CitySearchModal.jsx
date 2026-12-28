import { useEffect, useState } from "react";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { api } from "../../services/api";
function CitySearchModal({
  open,
  onClose,
  onSelectCity,
  onUseMyLocation
}) {
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api.get(
        `/theatres/india-cities?q=${encodeURIComponent(query.trim())}&limit=80`
      ).then((res) => {
        if (active) setData(res);
      }).catch(() => {
        if (active) setData(null);
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, query.trim() ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query]);
  if (!open) return null;
  return <div
    className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-start justify-center pt-16 px-4 pb-6"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
    aria-label="Search any city or town in India"
  >
      <div
    className="w-full max-w-2xl rounded-2xl bg-[#111115] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
    onClick={(e) => e.stopPropagation()}
  >
        {
    /* Header */
  }
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-white">
              Search Any City or Town in India
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Covers 6,500+ Indian cities &amp; towns across all states/UTs plus 6-digit pincodes.
            </p>
          </div>
          <button
    type="button"
    aria-label="Close city search"
    onClick={onClose}
    className="w-9 h-9 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors"
  >
            <X className="w-4 h-4" />
          </button>
        </div>

        {
    /* Search Input + Use My Location */
  }
        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#FF1A1A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
    autoFocus
    type="text"
    value={query}
    onChange={(e) => setQuery(e.target.value)}
    placeholder="Type a city, town, state, or 6-digit pincode (e.g. Guntur, 500001)..."
    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/40 focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <button
    type="button"
    onClick={() => {
      onClose();
      onUseMyLocation();
    }}
    className="btn-brand inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
  >
            <LocateFixed className="w-4 h-4" />
            Use my location
          </button>
        </div>

        {
    /* Grouped Results */
  }
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {loading ? <div className="py-10 text-center text-sm text-white/55">
              {/^\d{6}$/.test(query.trim()) ? "Looking up Indian pincode..." : "Searching cities across India..."}
            </div> : data?.error ? <div className="py-8 text-center text-sm text-white/70">{data.error}</div> : !data || data.groupedByState.length === 0 ? <div className="py-10 text-center text-sm text-white/60">
              No matching city, town, or pincode found for &ldquo;{query}&rdquo;.
            </div> : data.groupedByState.map((group) => <div key={group.state}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FF1A1A] mb-2 px-1">
                  {group.state}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.cities.map((c) => <button
    key={`${c.name}-${c.state}-${c.pincode || c.lat}`}
    type="button"
    onClick={() => {
      onSelectCity(c);
      onClose();
    }}
    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/10 hover:border-[#FF1A1A] hover:bg-[#FF1A1A]/10 text-left transition-colors"
  >
                      <span className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-[#FF1A1A] shrink-0" />
                        <span className="text-sm text-white font-medium truncate">
                          {c.name}
                        </span>
                      </span>
                      {c.pincode && <span className="font-mono-tabular text-[11px] text-white/60 shrink-0">
                          {c.pincode}
                        </span>}
                    </button>)}
                </div>
              </div>)}
        </div>

        {
    /* GeoNames Attribution Footer */
  }
        <div className="px-5 py-3 border-t border-white/10 bg-[#050505] flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/50">
          <span>
            {data?.query ? `${data.totalMatches.toLocaleString()} match${data.totalMatches === 1 ? "" : "es"}` : "Showing top Indian cities"}
          </span>
          <a
    href="https://www.geonames.org/"
    target="_blank"
    rel="noopener noreferrer"
    className="hover:text-white transition-colors"
  >
            {data?.attribution || "City & town data © GeoNames (CC BY 4.0)"}
          </a>
        </div>
      </div>
    </div>;
}
export {
  CitySearchModal
};
