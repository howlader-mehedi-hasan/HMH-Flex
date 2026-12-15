"use client";
import Link from "next/link";
import { useState } from "react";
import type { ProgressRecord } from "@/lib/progress";

const fmtTime = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

export default function HistoryClient({ initial }: { initial: ProgressRecord[] }) {
  const [items, setItems] = useState<ProgressRecord[]>(initial);

  async function removeOne(fileId: string) {
    setItems((prev) => prev.filter((x) => x.fileId !== fileId));
    await fetch(`/api/progress?fileId=${encodeURIComponent(fileId)}`, { method: "DELETE" });
  }

  async function clearAll() {
    if (!confirm("Clear your entire Continue Watching list?")) return;
    setItems([]);
    await fetch("/api/progress", { method: "DELETE" });
  }

  return (
    <div className="space-y-4">
      {items.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={clearAll}
            className="rounded-lg border border-red-500/40 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-600 hover:text-white"
          >
            Clear All History
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl bg-neutral-900 p-8 text-center text-sm text-neutral-400 ring-1 ring-white/10">
          Your Continue Watching history is empty.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const pct = p.duration > 0 ? Math.min(100, Math.round((p.position / p.duration) * 100)) : 0;
            return (
              <div key={p.fileId} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-neutral-900 p-4 ring-1 ring-white/10">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <Link href={`/watch/${p.fileId}`} className="relative h-16 w-28 shrink-0 overflow-hidden rounded bg-neutral-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/thumb/${p.fileId}`} alt="" className="h-full w-full object-cover" />
                    {pct > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                        <div className="h-full bg-red-600" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </Link>
                  <div className="min-w-0">
                    <Link href={`/watch/${p.fileId}`} className="block truncate text-sm font-bold text-white hover:text-red-500">
                      {p.fileName || "Video"}
                    </Link>
                    <p className="mt-1 text-xs text-neutral-400">
                      Stopped at {fmtTime(p.position)} {p.duration ? `/ ${fmtTime(p.duration)} (${pct}%)` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link href={`/watch/${p.fileId}`} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
                    ▶ Resume
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeOne(p.fileId)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-neutral-300 hover:bg-white hover:text-black"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
