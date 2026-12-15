"use client";
import { useEffect, useRef, useState } from "react";
import type { PartyRoom } from "@/lib/party";

export default function PartyClient({
  initialRoom,
  streamUrl,
  currentUsername,
}: {
  initialRoom: PartyRoom;
  streamUrl: string;
  currentUsername: string;
}) {
  const [room, setRoom] = useState<PartyRoom>(initialRoom);
  const [chat, setChat] = useState("");
  const [copied, setCopied] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isHost = currentUsername === room.hostUsername;

  const pushState = (isPlaying: boolean, position: number) => {
    if (!isHost) return;
    fetch(`/api/party/${room.roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPlaying, position }),
    }).catch(() => {});
  };

  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/party/${room.roomId}`).catch(() => null);
      if (!r?.ok) return;
      const d = await r.json().catch(() => ({}));
      if (!d.room) return;
      const next = d.room as PartyRoom;
      setRoom(next);

      if (!isHost && videoRef.current) {
        const v = videoRef.current;
        const elapsed = next.isPlaying ? (Date.now() - next.updatedAt) / 1000 : 0;
        const targetPos = next.position + elapsed;
        if (Math.abs(v.currentTime - targetPos) > 2.5) {
          v.currentTime = targetPos;
        }
        if (next.isPlaying && v.paused) v.play().catch(() => {});
        if (!next.isPlaying && !v.paused) v.pause();
      }
    }, 2000);
    return () => clearInterval(t);
  }, [room.roomId, isHost]);

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chat.trim()) return;
    const text = chat.trim();
    setChat("");
    const r = await fetch(`/api/party/${room.roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.room) setRoom(d.room);
    }
  }

  function copyInvite() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <div className="overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
          <video
            ref={videoRef}
            src={streamUrl}
            controls={isHost}
            playsInline
            className="aspect-video w-full bg-black"
            onPlay={(e) => pushState(true, e.currentTarget.currentTime)}
            onPause={(e) => pushState(false, e.currentTarget.currentTime)}
            onSeeked={(e) => pushState(!e.currentTarget.paused, e.currentTarget.currentTime)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-xs ring-1 ring-white/10">
          <div>
            <span className="font-bold text-red-400">Room {room.roomId}</span>
            <span className="mx-2 text-neutral-600">•</span>
            <span className="text-neutral-300">
              {isHost ? "You are the Host (Play/Pause/Seek syncs to everyone)" : `Synced to Host (@${room.hostUsername})`}
            </span>
          </div>
          <button
            type="button"
            onClick={copyInvite}
            className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
          >
            {copied ? "✓ Invite Link Copied" : "Copy Invite Link"}
          </button>
        </div>
      </div>

      <aside className="flex h-[420px] flex-col rounded-xl bg-neutral-900 ring-1 ring-white/10 lg:h-[calc(100vh-8rem)]">
        <div className="border-b border-white/10 px-4 py-3">
          <h2 className="text-sm font-bold">Live Party Chat</h2>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4 text-xs">
          {room.messages.map((m) => (
            <div key={m.id} className="rounded-lg bg-neutral-950/70 px-3 py-2">
              <span className="font-bold text-red-400">{m.sender}: </span>
              <span className="text-neutral-200">{m.text}</span>
            </div>
          ))}
        </div>
        <form onSubmit={sendChat} className="flex gap-2 border-t border-white/10 p-3">
          <input
            value={chat}
            onChange={(e) => setChat(e.target.value)}
            placeholder="Say something..."
            className="flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-red-500"
          />
          <button className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700">
            Send
          </button>
        </form>
      </aside>
    </div>
  );
}
