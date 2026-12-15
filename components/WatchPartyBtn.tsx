"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function WatchPartyBtn({ fileId, fileName }: { fileId: string; fileName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    const r = await fetch("/api/party", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId, fileName }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.roomId) router.push(`/party/${d.roomId}`);
    }
    setBusy(false);
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-600 hover:border-red-600 disabled:opacity-50"
    >
      {busy ? "Starting..." : "🍿 Watch Party"}
    </button>
  );
}
