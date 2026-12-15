"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type SubtitleTrack = { id: string; label: string };
export type NextVideo = { id: string; name: string };

export default function Player({
  id,
  name,
  streamUrl,
  initialPos = 0,
  subtitles = [],
  nextVideo = null,
  episodes = [],
}: {
  id: string;
  name: string;
  streamUrl: string;
  initialPos?: number;
  subtitles?: SubtitleTrack[];
  nextVideo?: NextVideo | null;
  episodes?: NextVideo[];
}) {
  const router = useRouter();
  const ref = useRef<HTMLVideoElement>(null);
  const applied = useRef(false);
  const sessionId = useRef("");
  const watchedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  const [speed, setSpeed] = useState(1);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sleepSec, setSleepSec] = useState<number>(0);
  const [showEpisodes, setShowEpisodes] = useState(false);
  const [normOn, setNormOn] = useState(false);
  const [liveSubs, setLiveSubs] = useState<SubtitleTrack[]>(subtitles);
  const [activeSub, setActiveSub] = useState<string>(subtitles[0]?.label || "");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const compRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    if (!sessionId.current) sessionId.current = `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const v = ref.current!;

    const tickWatched = () => {
      if (!v.paused && !v.ended && lastTickRef.current !== null) {
        watchedRef.current += (Date.now() - lastTickRef.current) / 1000;
      }
      lastTickRef.current = v.paused || v.ended ? null : Date.now();
    };

    const send = (ended = false) => {
      tickWatched();
      if (!ended && v.currentTime <= 5 && watchedRef.current <= 3) return;
      const payload = JSON.stringify({
        fileId: id,
        fileName: name,
        position: v.currentTime,
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        ended,
        sessionId: sessionId.current,
        watchedSeconds: Math.floor(watchedRef.current),
      });
      fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    };

    const onPlay = () => {
      lastTickRef.current = Date.now();
      setCountdown(null);
    };
    const onPause = () => send(false);
    const onEnded = () => {
      send(true);
      if (nextVideo) setCountdown(5);
    };
    const onUnload = () => send(false);

    const t = setInterval(() => {
      if (!v.paused && !v.ended) send(false);
    }, 10000);

    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onEnded);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      clearInterval(t);
      send(false);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onEnded);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [id, name, nextVideo]);



  useEffect(() => {
    const onAddSub = (ev: Event) => {
      const detail = (ev as CustomEvent<SubtitleTrack>).detail;
      if (!detail?.id) return;
      setLiveSubs((prev) => {
        if (prev.some((x) => x.id === detail.id)) return prev;
        return [...prev, detail];
      });
      setTimeout(() => {
        const v = ref.current;
        if (!v) return;
        const tracks = v.textTracks;
        for (let i = 0; i < tracks.length; i++) {
          tracks[i].mode = tracks[i].label === detail.label ? "showing" : "disabled";
        }
        setActiveSub(detail.label);
      }, 150);
    };
    window.addEventListener("hmh:add-subtitle", onAddSub);
    return () => window.removeEventListener("hmh:add-subtitle", onAddSub);
  }, []);

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepSec <= 0) return;
    const t = setInterval(() => {
      setSleepSec((prev) => {
        if (prev <= 1) {
          ref.current?.pause();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [sleepSec > 0]);

  // Countdown for Auto-Play Next Episode
  useEffect(() => {
    if (countdown === null || !nextVideo) return;
    if (countdown <= 0) {
      router.push(`/watch/${nextVideo.id}`);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, nextVideo, router]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "SELECT") return;
      const v = ref.current;
      if (!v) return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "k") {
        e.preventDefault();
        if (v.paused) v.play();
        else v.pause();
      } else if (k === "arrowleft" || k === "j") {
        e.preventDefault();
        v.currentTime = Math.max(0, v.currentTime - 10);
      } else if (k === "arrowright" || k === "l") {
        e.preventDefault();
        v.currentTime = Math.min(v.duration || v.currentTime + 10, v.currentTime + 10);
      } else if (k === "m") {
        v.muted = !v.muted;
      } else if (k === "f") {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else v.requestFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const skip = (delta: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || v.currentTime + delta, v.currentTime + delta));
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    if (ref.current) ref.current.playbackRate = next;
  };


  const toggleNormalize = () => {
    const v = ref.current;
    if (!v) return;
    const next = !normOn;
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const src = ctx.createMediaElementSource(v);
        const comp = ctx.createDynamicsCompressor();
        const gain = ctx.createGain();
        src.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        compRef.current = comp;
        gainRef.current = gain;
      }
      const ctx = audioCtxRef.current;
      const comp = compRef.current!;
      const gain = gainRef.current!;
      if (ctx.state === "suspended") ctx.resume();
      if (next) {
        comp.threshold.value = -28;
        comp.knee.value = 24;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.25;
        gain.gain.value = 1.35;
      } else {
        comp.threshold.value = 0;
        comp.ratio.value = 1;
        gain.gain.value = 1.0;
      }
      setNormOn(next);
    } catch {}
  };


  const selectSub = (label: string) => {
    setActiveSub(label);
    const v = ref.current;
    if (!v) return;
    const tracks = v.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = label && tracks[i].label === label ? "showing" : "disabled";
    }
  };

  const togglePiP = async () => {
    const v = ref.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture?.();
    } catch {}
  };

  return (
    <div className="relative flex flex-col">
      <div className="relative bg-black">
        <video
          ref={ref}
          src={streamUrl}
          controls
          autoPlay
          playsInline
          crossOrigin="anonymous"
          className="aspect-video max-h-[75vh] w-full bg-black md:h-[calc(100vh-8.5rem)] md:max-h-none"
          onLoadedMetadata={(e) => {
            if (!applied.current && initialPos > 5) {
              applied.current = true;
              e.currentTarget.currentTime = initialPos;
            }
            e.currentTarget.playbackRate = speed;
          }}
        >
          {liveSubs.map((s, idx) => (
            <track
              key={s.id}
              kind="subtitles"
              src={`/api/subtitles/${s.id}`}
              label={s.label}
              default={idx === 0}
            />
          ))}
        </video>

        {/* Up Next Countdown Overlay */}
        {countdown !== null && nextVideo && (
          <div className="absolute bottom-16 right-4 z-20 w-72 rounded-xl border border-white/20 bg-neutral-900/95 p-4 shadow-2xl backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-wider text-red-400">
              Up Next in {countdown}s
            </p>
            <p className="mt-1 truncate text-sm font-bold text-white">{nextVideo.name}</p>
            <div className="mt-3 flex gap-2">
              <Link
                href={`/watch/${nextVideo.id}`}
                className="flex-1 rounded-lg bg-white py-1.5 text-center text-xs font-bold text-black hover:bg-white/80"
              >
                ▶ Play Now
              </Link>
              <button
                type="button"
                onClick={() => setCountdown(null)}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-neutral-300 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Smart Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-neutral-950 px-4 py-3 text-xs text-neutral-300 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => skip(-10)}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
          >
            ↺ -10s
          </button>
          <button
            type="button"
            onClick={() => skip(10)}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
          >
            +10s ↻
          </button>
          <select
            value={speed}
            onChange={(e) => changeSpeed(Number(e.target.value))}
            aria-label="Playback speed"
            className="rounded-lg border border-white/15 bg-neutral-900 px-2.5 py-1.5 font-semibold text-white outline-none"
          >
            {[0.75, 1, 1.25, 1.5, 2].map((s) => (
              <option key={s} value={s}>{s}x Speed</option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleNormalize}
            title="Balance quiet dialogue and loud action scenes"
            className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
              normOn ? "border-emerald-500 bg-emerald-600/25 text-emerald-300" : "border-white/15 bg-white/5 text-white hover:bg-white/15"
            }`}
          >
            {normOn ? "🔊 Audio Normalized" : "🔈 Normalize Audio"}
          </button>
          <button
            type="button"
            onClick={togglePiP}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
          >
            PiP
          </button>
          <select
            value={sleepSec > 0 ? -1 : 0}
            onChange={(e) => {
              const mins = Number(e.target.value);
              if (mins >= 0) setSleepSec(mins * 60);
            }}
            aria-label="Sleep timer"
            className="rounded-lg border border-white/15 bg-neutral-900 px-2.5 py-1.5 font-semibold text-white outline-none"
          >
            {sleepSec > 0 && (
              <option value={-1}>
                💤 {Math.floor(sleepSec / 60)}:{String(sleepSec % 60).padStart(2, "0")}
              </option>
            )}
            <option value={0}>💤 Sleep Off</option>
            <option value={15}>15m Sleep</option>
            <option value={30}>30m Sleep</option>
            <option value={45}>45m Sleep</option>
            <option value={60}>60m Sleep</option>
          </select>
          {episodes.length > 1 && (
            <button
              type="button"
              onClick={() => setShowEpisodes((s) => !s)}
              className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                showEpisodes ? "border-red-500 bg-red-600/20 text-white" : "border-white/15 bg-white/5 text-white hover:bg-white/15"
              }`}
            >
              ☰ Episodes ({episodes.length})
            </button>
          )}
          {liveSubs.length > 0 && (
            <select
              value={activeSub}
              onChange={(e) => selectSub(e.target.value)}
              aria-label="Subtitle track"
              className="max-w-[180px] rounded-lg border border-emerald-500/40 bg-neutral-900 px-2.5 py-1.5 font-semibold text-emerald-300 outline-none"
            >
              <option value="">💬 CC: Off</option>
              {liveSubs.map((sub) => (
                <option key={sub.id} value={sub.label}>
                  💬 {sub.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-[11px] text-neutral-500 lg:inline">
            Shortcuts: Space/K Play • J/L ±10s • F Fullscreen • M Mute
          </span>
          {nextVideo && (
            <Link
              href={`/watch/${nextVideo.id}`}
              className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Next: {nextVideo.name.slice(0, 22)} →
            </Link>
          )}
        </div>
      </div>
      {showEpisodes && episodes.length > 1 && (
        <div className="border-t border-white/10 bg-neutral-900/95 px-4 py-4 md:px-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Episodes in this Collection
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {episodes.map((ep, idx) => (
              <Link
                key={ep.id}
                href={`/watch/${ep.id}`}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs transition ${
                  ep.id === id
                    ? "bg-red-600 font-bold text-white"
                    : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
                }`}
              >
                <span className="shrink-0 opacity-70">{idx + 1}.</span>
                <span className="truncate">{ep.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
