"use client";
import { useMemo, useState } from "react";
import Card from "@/components/Card";

type Item = { id?: string | null; name?: string | null; mimeType?: string | null; size?: string | null };

export default function FolderGrid({
  items,
  cover,
  savedIdsList,
}: {
  items: Item[];
  cover?: string | null;
  savedIdsList: string[];
}) {
  const [sort, setSort] = useState<"default" | "az" | "za" | "big" | "small">("default");
  const savedIds = useMemo(() => new Set(savedIdsList), [savedIdsList]);

  const sorted = useMemo(() => {
    const arr = [...items];
    if (sort === "az") arr.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    else if (sort === "za") arr.sort((a, b) => (b.name ?? "").localeCompare(a.name ?? ""));
    else if (sort === "big") arr.sort((a, b) => Number(b.size || 0) - Number(a.size || 0));
    else if (sort === "small") arr.sort((a, b) => Number(a.size || 0) - Number(b.size || 0));
    return arr;
  }, [items, sort]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-neutral-400">{items.length} items</span>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Sort items"
          className="rounded-lg border border-white/15 bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white outline-none"
        >
          <option value="default">Sort: Default (Folders First)</option>
          <option value="az">Name: A → Z</option>
          <option value="za">Name: Z → A</option>
          <option value="big">Size: Largest First</option>
          <option value="small">Size: Smallest First</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-x-4 sm:gap-y-10">
        {sorted.map((i) => (
          <Card key={i.id} f={i} wide cover={cover} savedIds={savedIds} />
        ))}
      </div>
    </div>
  );
}
