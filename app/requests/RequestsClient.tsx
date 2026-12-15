"use client";
import { useState } from "react";
import type { MovieRequest } from "@/lib/requests";

export default function RequestsClient({
  initial,
  isAdmin,
}: {
  initial: MovieRequest[];
  isAdmin: boolean;
}) {
  const [items, setItems] = useState<MovieRequest[]>(initial);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const r = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), note: note.trim() }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.request) setItems((prev) => [d.request, ...prev]);
      setTitle("");
      setNote("");
    }
    setBusy(false);
  }

  async function setStatus(id: string, status: "pending" | "added" | "declined") {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
    await fetch("/api/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4 rounded-xl bg-neutral-900 p-6 ring-1 ring-white/10">
        <h2 className="text-lg font-bold">Request a Movie or TV Show</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Movie / Series Title (e.g. Interstellar 2014)"
            required
            className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. 4K, Dual Audio, Season 2)"
            className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>
        <button
          disabled={busy}
          className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? "Sending..." : "Submit Request"}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">{isAdmin ? "All Family Requests" : "Your Requests"} ({items.length})</h2>
        {items.length === 0 ? (
          <div className="rounded-xl bg-neutral-900 p-6 text-center text-sm text-neutral-400 ring-1 ring-white/10">
            No movie requests yet.
          </div>
        ) : (
          items.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-neutral-900 p-4 ring-1 ring-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{r.title}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      r.status === "added"
                        ? "bg-emerald-600/30 text-emerald-300"
                        : r.status === "declined"
                          ? "bg-red-600/30 text-red-300"
                          : "bg-amber-600/30 text-amber-300"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-400">
                  Requested by @{r.username} {r.note ? `• ${r.note}` : ""}
                </p>
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus(r.id, "added")}
                    className="rounded-lg bg-emerald-600/80 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    ✓ Mark Added
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(r.id, "declined")}
                    className="rounded-lg border border-white/15 px-3 py-1 text-xs text-neutral-300 hover:bg-white hover:text-black"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
