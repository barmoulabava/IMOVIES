function BrandLogo({
  className = "",
  size = "md"
}) {
  const heightClass = size === "lg" ? "h-24 md:h-28" : size === "sm" ? "h-10 sm:h-11" : "h-11 sm:h-12 md:h-14";
  return <span className={`inline-flex items-center shrink-0 select-none bg-[#000000] ${className}`}>
      <img
    src="/assets/aistudio/imovies-logo.png"
    alt="IMOVIES"
    className={`${heightClass} w-auto object-contain block`}
    draggable={false}
  />
    </span>;
}
export {
  BrandLogo
};
