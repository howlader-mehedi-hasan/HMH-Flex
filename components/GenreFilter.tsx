"use client";
import { useState } from "react";
import Card from "./Card";
import type { TmdbMeta } from "@/lib/tmdb";

type Item = {
  id: string;
  name: string;
  mimeType: string;
  meta: TmdbMeta;
};

export default function GenreFilter({
  items,
  savedIdsList,
}: {
  items: Item[];
  savedIdsList: string[];
}) {
  const [active, setActive] = useState<string>("All");
  const savedIds = new Set(savedIdsList);

  const genres = Array.from(new Set(items.flatMap((i) => i.meta.genres))).slice(0, 10);
  if (genres.length === 0) return null;

  const filtered = active === "All" ? [] : items.filter((i) => i.meta.genres.includes(active));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">Genres:</span>
        {["All", ...genres].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setActive(g)}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              active === g
                ? "bg-red-600 text-white"
                : "border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/15"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {active !== "All" && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-x-4 sm:gap-y-8">
          {filtered.map((item) => (
            <Card
              key={item.id}
              f={{ id: item.id, name: item.name, mimeType: item.mimeType }}
              wide
              savedIds={savedIds}
              meta={item.meta}
            />
          ))}
        </div>
      )}
    </section>
  );
}
