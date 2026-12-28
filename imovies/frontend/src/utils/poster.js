function resolveMoviePoster(movie, language) {
  const base = movie.originalPosterUrl || movie.posterUrl || "";
  if (language === "all") {
    return movie.postersByLanguage?.[movie.originalLanguage] || base;
  }
  return movie.postersByLanguage?.[language] || base;
}
function resolveMovieTitle(movie, language) {
  if (language === "te" && movie.teluguTitle) return movie.teluguTitle;
  return movie.title;
}
export {
  resolveMoviePoster,
  resolveMovieTitle
};
