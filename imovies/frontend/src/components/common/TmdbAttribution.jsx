function TmdbAttribution({ cached, className = "" }) {
  return <div className={`flex flex-wrap items-center gap-2.5 text-[11px] text-white/50 ${className}`}>
      <span className="inline-flex items-center px-2 py-0.5 rounded border border-white/15 bg-[#111115] font-display font-bold tracking-wider text-white/80">
        TMDB
      </span>
      <span>
        This product uses the TMDB API but is not endorsed or certified by TMDB.
        {cached ? " (cached)" : ""}
      </span>
    </div>;
}
export {
  TmdbAttribution
};
