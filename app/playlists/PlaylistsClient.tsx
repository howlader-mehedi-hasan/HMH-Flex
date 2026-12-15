"use client";
import Link from "next/link";
import { useState } from "react";
import type { Playlist } from "@/lib/playlists";

export default function PlaylistsClient({ initial }: { initial: Playlist[] }) {
  const [lists, setLists] = useState<Playlist[]>(initial);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const r = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.playlist) setLists((p) => [d.playlist, ...p]);
      setName("");
    }
    setBusy(false);
  }

  async function del(id: string) {
    if (!confirm("Delete this playlist?")) return;
    setLists((p) => p.filter((x) => x.id !== id));
    await fetch(`/api/playlists?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  return (
    <div className="space-y-8">
      <form onSubmit={create} className="flex flex-wrap gap-3 rounded-xl bg-neutral-900 p-5 ring-1 ring-white/10">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name (e.g. Weekend Sci-Fi)"
          required
          className="flex-1 rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
        />
        <button
          disabled={busy}
          className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? "Creating..." : "+ Create Playlist"}
        </button>
      </form>

      {lists.length === 0 ? (
        <div className="rounded-xl bg-neutral-900 p-8 text-center text-sm text-neutral-400 ring-1 ring-white/10">
          No playlists yet. Create one above, then add videos from any Watch page!
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((pl) => (
            <div key={pl.id} className="flex flex-col justify-between rounded-xl bg-neutral-900 p-5 ring-1 ring-white/10">
              <div>
                <Link href={`/playlists/${pl.id}`} className="text-lg font-bold text-white hover:text-red-500">
                  🎶 {pl.name}
                </Link>
                <p className="mt-1 text-xs text-neutral-400">{pl.items.length} video{pl.items.length === 1 ? "" : "s"}</p>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <Link href={`/playlists/${pl.id}`} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600">
                  Open →
                </Link>
                <button
                  type="button"
                  onClick={() => del(pl.id)}
                  className="text-xs text-red-400 hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
