import { useEffect, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  FlaskConical,
  Globe,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Tv
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { CitySearchModal } from "../../components/theatre/CitySearchModal";
function TheatresPage() {
  const { city, setCity } = useAuth();
  const [searchParams] = useSearchParams();
  const [theatres, setTheatres] = useState([]);
  const [loadingTestTheatres, setLoadingTestTheatres] = useState(true);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [nearby, setNearby] = useState(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState(null);
  const [lastCoords, setLastCoords] = useState(null);
  const [activeStateLabel, setActiveStateLabel] = useState("");
  const [selectedCinema, setSelectedCinema] = useState(null);
  useEffect(() => {
    setLoadingTestTheatres(true);
    const params = new URLSearchParams({ includeShows: "true" });
    if (lastCoords) {
      params.set("lat", lastCoords.lat.toFixed(5));
      params.set("lng", lastCoords.lng.toFixed(5));
    } else if (city && city !== "All") {
      params.set("city", city);
    }
    api.get(`/theatres?${params.toString()}`).then((res) => setTheatres(res || [])).catch(() => {
    }).finally(() => setLoadingTestTheatres(false));
  }, [city, lastCoords]);
  const loadNearbyByCoords = async (lat, lng, label, state) => {
    setNearbyLoading(true);
    setNearbyError(null);
    setLastCoords({ lat, lng, label, state });
    setActiveStateLabel(state || "");
    try {
      const cityParam = encodeURIComponent(label);
      const data = await api.get(
        `/theatres/nearby?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}&radius=12000&city=${cityParam}`
      );
      setNearby(data);
      setSelectedCinema(data.cinemas[0] || null);
      if (data.cinemas.length === 0) {
        setNearbyError(
          `No named cinemas were found on OpenStreetMap within 12 km of ${label}. Try searching a nearby district or city.`
        );
      }
    } catch (err) {
      setNearbyError(
        err instanceof Error ? err.message : "Nearby cinema servers are temporarily busy. Please tap Retry in a few seconds."
      );
    } finally {
      setNearbyLoading(false);
    }
  };
  const handleUseMyLocation = () => {
    setNearbyError(null);
    if (!navigator.geolocation) {
      setNearbyError("Geolocation is not supported in this browser. Tap Search City to pick any town in India.");
      return;
    }
    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void loadNearbyByCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          "Your Location"
        );
      },
      (err) => {
        setNearbyLoading(false);
        setNearbyError(
          err.code === err.PERMISSION_DENIED ? "Location permission was denied. Tap Search City to choose any Indian city, town, or pincode." : "Unable to detect your location. Tap Search City to choose any Indian city or town."
        );
      },
      { enableHighAccuracy: false, timeout: 1e4, maximumAge: 6e4 }
    );
  };
  const handleSelectIndiaCity = (selected) => {
    const cleanCity = selected.name.replace(/\s*\(.*?\)\s*/g, "").trim();
    setCity(cleanCity || selected.name);
    void loadNearbyByCoords(selected.lat, selected.lng, selected.name, selected.state);
  };
  useEffect(() => {
    if (searchParams.get("searchCity") === "1") {
      setSearchModalOpen(true);
    } else if (searchParams.get("nearby") === "1") {
      handleUseMyLocation();
    } else if (city && city !== "All") {
      api.get(
        `/theatres/geocode?city=${encodeURIComponent(city)}`
      ).then((geo) => {
        void loadNearbyByCoords(geo.lat, geo.lng, city, geo.state);
      }).catch(() => {
      });
    }
  }, []);
  const headerLocation = lastCoords?.label || (city !== "All" ? city : "India");
  const mapEmbedUrl = (() => {
    const focusLat = selectedCinema?.lat ?? nearby?.origin.lat;
    const focusLng = selectedCinema?.lng ?? nearby?.origin.lng;
    if (focusLat === void 0 || focusLng === void 0) return null;
    const d = 0.025;
    const bbox = `${(focusLng - d).toFixed(5)},${(focusLat - d * 0.65).toFixed(5)},${(focusLng + d).toFixed(5)},${(focusLat + d * 0.65).toFixed(5)}`;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${focusLat.toFixed(5)},${focusLng.toFixed(5)}`;
  })();
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 max-w-[1440px] mx-auto px-4 md:px-8 space-y-14">
      {
    /* REAL CINEMA LOCATOR */
  }
      <section className="rounded-2xl bg-[#111115] border border-white/10 p-6 md:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <h1 className="font-display font-bold text-3xl md:text-4xl text-white">
              Cinemas in <span className="text-[#FF1A1A]">{headerLocation}</span>
            </h1>
            <p className="text-sm text-white/60 mt-2 max-w-2xl">
              {activeStateLabel ? `${activeStateLabel} · ` : ""}
              Real cinema locations from OpenStreetMap with verified name, address, distance, website, directions, and BookMyShow showtime search links. No invented showtimes, seats, or prices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
    type="button"
    onClick={() => setSearchModalOpen(true)}
    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-white/25 bg-[#050505] text-sm font-semibold text-white hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
  >
              <Search className="w-4 h-4 text-[#FF1A1A]" />
              Search City
            </button>

            <button
    type="button"
    disabled={nearbyLoading}
    onClick={handleUseMyLocation}
    className="btn-brand inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold whitespace-nowrap disabled:opacity-50"
  >
              <LocateFixed className="w-4 h-4" />
              {nearbyLoading ? "Finding cinemas..." : "Use my location"}
            </button>
          </div>
        </div>

        {
    /* Friendly Error with Retry */
  }
        {nearbyError && <div className="rounded-xl bg-[#050505] border border-[#FF1A1A]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-white/85">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#FF1A1A] shrink-0 mt-0.5" />
              <span>{nearbyError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lastCoords && <button
    type="button"
    disabled={nearbyLoading}
    onClick={() => void loadNearbyByCoords(
      lastCoords.lat,
      lastCoords.lng,
      lastCoords.label,
      lastCoords.state
    )}
    className="btn-brand inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
  >
                  <RefreshCw className={`w-3.5 h-3.5 ${nearbyLoading ? "animate-spin" : ""}`} />
                  Retry
                </button>}
              <button
    type="button"
    onClick={() => setSearchModalOpen(true)}
    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:border-[#FF1A1A] whitespace-nowrap"
  >
                Pick another city
              </button>
            </div>
          </div>}

        {
    /* Loading skeleton */
  }
        {nearbyLoading && !nearby && <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5">
            <div className="h-[360px] rounded-xl skeleton" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-28 rounded-xl skeleton" />)}
            </div>
          </div>}

        {
    /* Map + Real Cinema List */
  }
        {nearby && nearby.cinemas.length > 0 && <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/60">
              <span>
                Showing <strong className="text-white">{nearby.cinemas.length}</strong> real cinemas within{" "}
                {nearby.radiusKm} km of <strong className="text-white">{headerLocation}</strong> (source:{" "}
                {nearby.source}
                {nearby.stale ? " · cached backup" : nearby.cached ? " · cached" : ""})
              </span>
              <a
    href="https://www.geonames.org/"
    target="_blank"
    rel="noopener noreferrer"
    className="text-white/45 hover:text-white transition-colors"
  >
                Cities © GeoNames (CC BY 4.0)
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5">
              {
    /* Interactive OSM Map */
  }
              <div className="rounded-xl overflow-hidden border border-white/15 bg-[#050505] min-h-[340px] lg:min-h-[480px] flex flex-col">
                {mapEmbedUrl ? <iframe
    title="Real Cinemas OpenStreetMap"
    src={mapEmbedUrl}
    className="w-full h-full flex-1 min-h-[340px] border-0"
    loading="lazy"
    referrerPolicy="no-referrer"
  /> : <div className="flex-1 flex items-center justify-center text-white/50 text-sm">
                    Select a cinema to preview map location.
                  </div>}
                {selectedCinema && <div className="p-4 border-t border-white/10 bg-[#111115] flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-white text-sm truncate">
                        {selectedCinema.name}
                      </p>
                      <p className="text-xs text-white/55 truncate">
                        {selectedCinema.distanceKm.toFixed(1)} km away · {selectedCinema.address}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
    href={selectedCinema.bookMyShowSearchUrl}
    target="_blank"
    rel="noopener noreferrer"
    className="px-3.5 py-2 rounded-lg border border-white/20 text-xs font-semibold text-white hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
  >
                        BookMyShow
                      </a>
                      <a
    href={selectedCinema.directionsUrl}
    target="_blank"
    rel="noopener noreferrer"
    className="btn-brand inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
  >
                        <Navigation className="w-3.5 h-3.5" />
                        Directions
                      </a>
                    </div>
                  </div>}
              </div>

              {
    /* Real Cinema Cards — NO fake showtimes, seats, or prices */
  }
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {nearby.cinemas.map((c) => {
    const isActive = selectedCinema?.id === c.id;
    return <div
      key={c.id}
      onClick={() => setSelectedCinema(c)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") setSelectedCinema(c);
      }}
      className={`rounded-xl p-4 border transition-all cursor-pointer space-y-3 ${isActive ? "bg-[#17171d] border-[#FF1A1A] shadow-[0_0_24px_rgba(255,26,26,0.16)]" : "bg-[#050505] border-white/10 hover:border-white/30"}`}
    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-display font-bold text-white text-base leading-snug">
                            {c.name}
                          </h2>
                          <p className="text-xs text-white/60 mt-1 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#FF1A1A] shrink-0 mt-0.5" />
                            <span>{c.address}</span>
                          </p>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#FF1A1A] shrink-0">
                          {c.distanceKm.toFixed(1)} km
                        </span>
                      </div>

                      {(c.operator || c.phone || c.website) && <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/65">
                          {c.operator && <span>{c.operator}</span>}
                          {c.phone && <a
      href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 hover:text-white"
    >
                              <Phone className="w-3 h-3 text-[#FF1A1A]" />
                              {c.phone}
                            </a>}
                          {c.website && <a
      href={c.website}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-white/80 hover:text-[#FF1A1A]"
    >
                              <Globe className="w-3 h-3 text-[#FF1A1A]" />
                              Website
                            </a>}
                        </div>}

                      <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2.5">
                        <a
      href={c.directionsUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="btn-brand inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
    >
                          <Navigation className="w-3.5 h-3.5" />
                          Directions
                        </a>

                        <a
      href={c.bookMyShowSearchUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 bg-[#111115] text-xs font-semibold text-white hover:border-[#FF1A1A] transition-colors whitespace-nowrap"
    >
                          <ExternalLink className="w-3.5 h-3.5 text-[#FF1A1A]" />
                          Check showtimes on BookMyShow
                        </a>

                        <a
      href={c.osmUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="text-[11px] text-white/50 hover:text-white ml-auto"
    >
                          OpenStreetMap
                        </a>
                      </div>
                    </div>;
  })}
              </div>
            </div>
          </div>}

        {!nearby && !nearbyLoading && !nearbyError && <div className="rounded-xl bg-[#050505] border border-white/10 p-10 text-center space-y-3">
            <p className="font-display font-semibold text-white text-lg">
              Choose any city or town in India
            </p>
            <p className="text-sm text-white/55 max-w-md mx-auto">
              Tap Search City to browse 6,500+ Indian cities &amp; towns by state or pincode, or tap Use my location for instant nearby cinemas.
            </p>
          </div>}
      </section>

      {
    /* ADMIN-ADDED IN-APP TEST THEATRES */
  }
      <section>
        <div className="rounded-2xl bg-[#111115] border border-[#C90000]/50 p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#C90000]/20 border border-[#FF1A1A]/50 text-xs font-semibold text-white mb-3">
                <FlaskConical className="w-3.5 h-3.5 text-[#FF1A1A]" />
                IMOVIES test theatre
              </div>
              <h2 className="font-display font-bold text-2xl md:text-3xl text-white">
                In-App Test Booking Halls
              </h2>
              <p className="text-sm text-white/60 mt-1.5 max-w-2xl">
                In-app seat locking and checkout are enabled only for theatres and shows added by an IMOVIES admin. Payments run in <strong className="text-white">Razorpay test mode</strong> — bookings here are simulated test tickets, not real cinema tickets.
              </p>
            </div>
          </div>

          {loadingTestTheatres ? <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((i) => <div key={i} className="h-52 rounded-xl skeleton" />)}
            </div> : theatres.length === 0 ? <div className="rounded-xl bg-[#050505] border border-white/10 p-8 text-center text-sm text-white/60">
              No IMOVIES test theatres configured in {city} yet. Real cinemas above are still available with directions and BookMyShow showtime search links.
            </div> : <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {theatres.map((t) => <div
    key={t.id}
    className="rounded-xl bg-[#050505] border border-white/10 p-6 flex flex-col justify-between gap-5 hover:border-[#FF1A1A]/60 transition-colors"
  >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-xl text-white">{t.name}</h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {typeof t.distanceKm === "number" && <span className="text-[10px] font-mono-tabular font-semibold px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 whitespace-nowrap">
                            {t.distanceKm} km away
                          </span>}
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded border border-[#C90000]/70 bg-[#C90000]/15 text-white whitespace-nowrap">
                          Test Theatre
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-white/60 mt-1.5 inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#FF1A1A] shrink-0" />
                      {t.address}, {t.city}, {t.state} {t.pincode}
                    </p>
                    {t.contactPhone && <p className="text-xs text-white/50 mt-1 inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        {t.contactPhone}
                      </p>}

                    <p className="text-xs text-white/55 mt-4">{t.facilities.join(" · ")}</p>

                    {t.shows && t.shows.length > 0 && <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                          Upcoming Test Showtimes
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {t.shows.slice(0, 6).map((s) => <Link
    key={s.id}
    to={`/book/${s.id}`}
    className="px-2.5 py-1.5 rounded-lg bg-[#111115] border border-white/15 hover:border-[#FF1A1A] text-[11px] transition-colors"
  >
                              <span className="font-mono-tabular font-semibold text-white">
                                {s.startTime}
                              </span>
                              <span className="text-white/50 ml-1.5">
                                {s.date.slice(5)} · {s.format}
                              </span>
                              {typeof s.minPrice === "number" && <span className="font-mono-tabular text-[#FF1A1A] ml-1.5 font-semibold">
                                  ₹{s.minPrice}+
                                </span>}
                            </Link>)}
                        </div>
                      </div>}

                    {t.screens && t.screens.length > 0 && <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                        {t.screens.map((s) => <div key={s.id} className="flex items-center justify-between text-xs">
                            <span className="text-white/85 inline-flex items-center gap-1.5">
                              <Tv className="w-3.5 h-3.5 text-[#FF1A1A]" />
                              {s.name}
                            </span>
                            <span className="text-white/55 font-mono-tabular">
                              {s.layoutPreset === "DIAMOND" ? "Diamond Kiosk" : "Rectangular"} · {s.seatCount} seats
                            </span>
                          </div>)}
                      </div>}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-white/50">
                      Razorpay test mode · Not a real ticket
                    </span>
                    <div className="flex items-center gap-2">
                      {!lastCoords && <button
    type="button"
    onClick={handleUseMyLocation}
    className="px-3 py-2 rounded-lg border border-white/15 text-[11px] text-white/75 hover:border-[#FF1A1A] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
  >
                          <LocateFixed className="w-3.5 h-3.5" /> Sort Near Me
                        </button>}
                      <Link
    to="/movies?status=NOW_SHOWING"
    className="btn-brand px-5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
  >
                        Browse Test Shows
                      </Link>
                    </div>
                  </div>
                </div>)}
            </div>}
        </div>
      </section>

      <CitySearchModal
    open={searchModalOpen}
    onClose={() => setSearchModalOpen(false)}
    onSelectCity={handleSelectIndiaCity}
    onUseMyLocation={handleUseMyLocation}
  />
    </div>;
}
export {
  TheatresPage
};
