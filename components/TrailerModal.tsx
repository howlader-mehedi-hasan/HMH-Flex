"use client";
import Link from "next/link";
import { useState } from "react";
import type { TmdbMeta } from "@/lib/tmdb";

export default function TrailerModal({
  fileId,
  rawName,
  cleanName,
  initialMeta,
}: {
  fileId: string;
  rawName: string;
  cleanName: string;
  initialMeta?: TmdbMeta | null;
}) {
  const [open, setOpen] = useState(false);
  const [meta, setMeta] = useState<TmdbMeta | null>(initialMeta ?? null);
  const [loading, setLoading] = useState(false);

  async function openModal() {
    setOpen(true);
    if (!meta?.trailerKey) {
      setLoading(true);
      const r = await fetch(`/api/tmdb?name=${encodeURIComponent(rawName)}`).catch(() => null);
      if (r?.ok) {
        const d = await r.json().catch(() => ({}));
        if (d.meta) setMeta(d.meta);
      }
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="flex items-center gap-2 rounded border border-white/30 bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
      >
        ⓘ Info & Trailer
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl bg-neutral-900 text-white shadow-2xl ring-1 ring-white/15"
          >
            <div className="relative aspect-video w-full bg-black">
              {meta?.trailerKey ? (
                <iframe
                  src={`https://www.youtube.com/embed/${meta.trailerKey}?autoplay=1`}
                  title={meta.title}
                  allow="autoplay; encrypted-media"
                  allowFullScreen
                  className="h-full w-full"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={meta?.backdropUrl || `/api/thumb/${fileId}?s=l`}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-sm text-white hover:bg-white hover:text-black"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-black">{meta?.title || cleanName}</h2>
                <div className="flex items-center gap-2 text-xs">
                  {meta?.rating && (
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                      ★ {meta.rating}
                    </span>
                  )}
                  {meta?.year && <span className="rounded bg-white/10 px-2 py-0.5">{meta.year}</span>}
                </div>
              </div>

              {meta?.genres?.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {meta.genres.map((g) => (
                    <span key={g} className="rounded-full bg-red-600/20 px-2.5 py-0.5 text-xs text-red-300">
                      {g}
                    </span>
                  ))}
                </div>
              ) : null}

              <p className="text-sm leading-relaxed text-neutral-300">
                {loading
                  ? "Loading movie details..."
                  : meta?.overview || "Stream directly from your private Google Drive library."}
              </p>

              <div className="pt-2">
                <Link
                  href={`/watch/${fileId}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                >
                  ▶ Play Movie
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
