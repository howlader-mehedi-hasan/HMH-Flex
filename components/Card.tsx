import Link from "next/link";
import { clean, isFolder } from "@/lib/media-utils";
import type { TmdbMeta } from "@/lib/tmdb";
import WatchlistBtn from "./WatchlistBtn";

type F = { id?: string | null; name?: string | null; mimeType?: string | null };

export default function Card({
  f,
  cover,
  wide,
  savedIds,
  meta,
  progressPct,
}: {
  f: F;
  cover?: string | null;
  wide?: boolean;
  savedIds?: Set<string>;
  meta?: TmdbMeta | null;
  progressPct?: number;
}) {
  const folder = isFolder(f.mimeType);
  const href = folder ? `/folder/${f.id}` : `/watch/${f.id}`;
  const img = folder ? cover : f.id;
  const name = meta?.title || clean(f.name ?? "");
  const isSaved = Boolean(f.id && savedIds?.has(f.id));
  const thumbSrc = !folder && (meta?.backdropUrl || meta?.posterUrl)
    ? (meta.backdropUrl || meta.posterUrl)!
    : img
      ? `/api/thumb/${img}`
      : null;

  return (
    <Link
      href={href}
      className={`group relative block shrink-0 snap-start transition-all duration-300 hover:z-10 md:hover:scale-[1.06] ${wide ? "w-full" : "w-44 sm:w-52 md:w-60"}`}
    >
      <div className="media-card-overlay relative aspect-video overflow-hidden rounded-md bg-neutral-800 shadow-lg ring-1 ring-white/5 transition group-hover:ring-2 group-hover:ring-white/60">
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbSrc} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-neutral-700 to-neutral-900 text-5xl">{folder ? "📁" : "🎬"}</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
        {folder && <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">Collection</span>}
        {!folder && meta?.rating && (
          <span className="absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
            ★ {meta.rating}
          </span>
        )}
        {!folder && f.id && (
          <div className="absolute right-2 top-2 z-20 opacity-90 transition md:opacity-0 md:group-hover:opacity-100">
            <WatchlistBtn
              fileId={f.id}
              fileName={f.name ?? name}
              mimeType={f.mimeType}
              initialSaved={isSaved}
              compact
            />
          </div>
        )}
        <p className="absolute bottom-2 left-3 right-3 line-clamp-2 text-sm font-semibold drop-shadow">
          {name} {meta?.year ? <span className="text-xs font-normal text-neutral-300">({meta.year})</span> : null}
        </p>
        {!folder && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-xl text-black">▶</span>
          </div>
        )}
        {!folder && typeof progressPct === "number" && progressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 z-20 h-1 bg-white/25">
            <div className="h-full bg-red-600" style={{ width: `${Math.min(100, Math.max(3, progressPct))}%` }} />
          </div>
        )}
      </div>
    </Link>
  );
}
