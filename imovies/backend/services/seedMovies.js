import { hasTmdbKey } from "../config/env.js";
import { store } from "../config/store.js";
import { fetchMoviesFromTmdb } from "./tmdb.js";
async function run() {
  await store.init();
  if (!hasTmdbKey()) {
    console.log("TMDB_API_KEY is not set. Existing IMOVIES catalog remains intact.");
    console.log("Set TMDB_API_KEY in your environment and re-run npm run seed:movies to sync live TMDB movies.");
    process.exit(0);
  }
  const { movies, error } = await fetchMoviesFromTmdb(["te", "hi", "en", "ta", "ml", "kn"]);
  if (error) {
    console.error(error);
    process.exit(1);
  }
  let upserted = 0;
  await store.mutate((db) => {
    for (const incoming of movies) {
      const idx = db.movies.findIndex((m) => m.tmdbId && m.tmdbId === incoming.tmdbId);
      if (idx >= 0) {
        db.movies[idx] = { ...db.movies[idx], ...incoming, id: db.movies[idx].id };
      } else {
        db.movies.unshift(incoming);
      }
      upserted++;
    }
    db.settings.tmdbLastSyncAt = (/* @__PURE__ */ new Date()).toISOString();
  });
  console.log(`Synced ${upserted} movies from TMDB.`);
  process.exit(0);
}
run().catch((err) => {
  console.error(err);
  process.exit(1);
});
