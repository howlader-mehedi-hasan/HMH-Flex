"use client";
import { useState } from "react";

export default function WatchlistBtn({
  fileId,
  fileName,
  mimeType = "video/mp4",
  initialSaved = false,
  compact = false,
}: {
  fileId: string;
  fileName: string;
  mimeType?: string | null;
  initialSaved?: boolean;
  compact?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    const prev = saved;
    setSaved(!prev);
    const r = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId, fileName, mimeType: mimeType || "video/mp4" }),
    }).catch(() => null);
    if (r?.ok) {
      const d = await r.json().catch(() => ({}));
      if (typeof d.saved === "boolean") setSaved(d.saved);
    } else {
      setSaved(prev);
    }
    setBusy(false);
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        title={saved ? "Remove from My List" : "Add to My List"}
        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow transition ${
          saved ? "bg-red-600 text-white" : "bg-black/70 text-white hover:bg-white hover:text-black"
        }`}
      >
        {saved ? "✓" : "+"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`flex items-center gap-2 rounded px-5 py-2.5 text-sm font-bold transition ${
        saved
          ? "bg-red-600/90 text-white hover:bg-red-700"
          : "border border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
      }`}
    >
      {saved ? "✓ In My List" : "+ My List"}
    </button>
  );
}
