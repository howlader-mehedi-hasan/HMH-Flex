"use client";
import { useEffect, useState } from "react";
import type { Playlist } from "@/lib/playlists";

export default function AddToPlaylistBtn({ fileId, fileName }: { fileId: string; fileName: string }) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<Playlist[]>([]);
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    fetch("/api/playlists")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.playlists) setLists(d.playlists); })
      .catch(() => {});
  }, [open]);

  async function add(playlistId: string) {
    const r = await fetch("/api/playlists", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playlistId, fileId, fileName }),
    });
    if (r.ok) {
      setMsg("✓ Added!");
      setTimeout(() => { setMsg(""); setOpen(false); }, 1000);
    }
  }

  async function createAndAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const r = await fetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.playlist?.id) {
        setNewName("");
        await add(d.playlist.id);
      }
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white hover:text-black"
      >
        🎶 + Playlist
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-white/15 bg-neutral-900 p-3 text-xs text-white shadow-2xl">
          <p className="mb-2 font-bold">Add to Playlist</p>
          {msg && <p className="mb-2 text-emerald-400">{msg}</p>}
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {lists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => add(pl.id)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
              >
                <span className="truncate">{pl.name}</span>
                <span className="text-neutral-400">({pl.items.length})</span>
              </button>
            ))}
          </div>
          <form onSubmit={createAndAdd} className="mt-2 flex gap-1.5 border-t border-white/10 pt-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New playlist..."
              className="flex-1 rounded bg-neutral-800 px-2 py-1 text-white outline-none"
            />
            <button className="rounded bg-red-600 px-2 py-1 font-semibold text-white">+</button>
          </form>
        </div>
      )}
    </div>
  );
}
