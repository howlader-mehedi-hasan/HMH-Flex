export type TmdbMeta = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  rating: number | null;
  year: string | null;
  genres: string[];
  trailerKey: string | null;
};

const GENRES: Record<number, string> = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
  99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
  27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi",
  53: "Thriller", 10752: "War", 37: "Western", 10759: "Action & Adventure",
  10765: "Sci-Fi & Fantasy",
};

const cache = new Map<string, { data: TmdbMeta | null; exp: number }>();

export function parseMediaTitle(rawName: string): { title: string; year?: string } {
  const noExt = rawName.replace(/\.[a-z0-9]{2,4}$/i, "");
  const yearMatch = noExt.match(/\b(19\d{2}|20\d{2})\b/);
  const year = yearMatch?.[1];

  let cleaned = noExt
    .replace(/[\[\(].*?[\]\)]/g, " ")
    .replace(/\b(2160p|1080p|720p|480p|4k|uhd|hdr|webrip|web-dl|bluray|brrip|dvdrip|hdrip|x264|x265|hevc|h\.?264|h\.?265|aac|ac3|dts|atmos|yify|rarbg|10bit|dual|hindi|english|bangla|sub|esub)\b/gi, " ")
    .replace(/[._-]+/g, " ");

  if (year) {
    cleaned = cleaned.replace(new RegExp(`\\b${year}\\b.*$`), "");
  }
  return { title: cleaned.replace(/\s+/g, " ").trim(), year };
}

export async function lookupTmdb(rawName: string, withTrailer = false): Promise<TmdbMeta | null> {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key || !rawName) return null;

  const cacheKey = `${rawName}::${withTrailer}`;
  const hit = cache.get(cacheKey);
  if (hit && hit.exp > Date.now()) return hit.data;

  const { title, year } = parseMediaTitle(rawName);
  if (!title) return null;

  try {
    const url = new URL("https://api.themoviedb.org/3/search/multi");
    url.searchParams.set("api_key", key);
    url.searchParams.set("query", title);
    url.searchParams.set("include_adult", "false");

    const res = await fetch(url.toString(), { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const json = await res.json();
    const candidates = (json.results ?? []).filter(
      (r: { media_type?: string }) => r.media_type === "movie" || r.media_type === "tv",
    );
    if (!candidates.length) {
      cache.set(cacheKey, { data: null, exp: Date.now() + 6 * 3600_000 });
      return null;
    }

    const best =
      (year &&
        candidates.find((c: { release_date?: string; first_air_date?: string }) =>
          (c.release_date || c.first_air_date || "").startsWith(year),
        )) ||
      candidates[0];

    const mediaType: "movie" | "tv" = best.media_type === "tv" ? "tv" : "movie";
    let trailerKey: string | null = null;
    let genres: string[] = (best.genre_ids ?? []).map((id: number) => GENRES[id]).filter(Boolean);

    if (withTrailer) {
      const detUrl = `https://api.themoviedb.org/3/${mediaType}/${best.id}?api_key=${key}&append_to_response=videos`;
      const detRes = await fetch(detUrl, { next: { revalidate: 86400 } }).catch(() => null);
      if (detRes?.ok) {
        const det = await detRes.json();
        if (Array.isArray(det.genres)) {
          genres = det.genres.map((g: { name: string }) => g.name).filter(Boolean);
        }
        const vids = det.videos?.results ?? [];
        const yt =
          vids.find((v: { site: string; type: string }) => v.site === "YouTube" && v.type === "Trailer") ||
          vids.find((v: { site: string }) => v.site === "YouTube");
        trailerKey = yt?.key ?? null;
      }
    }

    const meta: TmdbMeta = {
      tmdbId: best.id,
      mediaType,
      title: best.title || best.name || title,
      overview: best.overview || "",
      posterUrl: best.poster_path ? `https://image.tmdb.org/t/p/w500${best.poster_path}` : null,
      backdropUrl: best.backdrop_path ? `https://image.tmdb.org/t/p/w1280${best.backdrop_path}` : null,
      rating: typeof best.vote_average === "number" && best.vote_average > 0 ? Number(best.vote_average.toFixed(1)) : null,
      year: (best.release_date || best.first_air_date || "").slice(0, 4) || year || null,
      genres: genres.slice(0, 3),
      trailerKey,
    };

    cache.set(cacheKey, { data: meta, exp: Date.now() + 24 * 3600_000 });
    return meta;
  } catch {
    return null;
  }
}
