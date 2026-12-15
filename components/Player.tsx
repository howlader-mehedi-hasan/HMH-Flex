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
  const containerRef = useRef<HTMLDivElement>(null);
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string>("");
  const [isFs, setIsFs] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const compRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 1800);
  };

  useEffect(() => {
    if (!sessionId.current) {
      sessionId.current = `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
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
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const onAddSub = (ev: Event) => {
      const detail = (ev as CustomEvent<SubtitleTrack>).detail;
      if (!detail?.id) return;
      setLiveSubs((prev) => (prev.some((x) => x.id === detail.id) ? prev : [...prev, detail]));
      setTimeout(() => {
        const v = ref.current;
        if (!v) return;
        const tracks = v.textTracks;
        for (let i = 0; i < tracks.length; i++) {
          tracks[i].mode = tracks[i].label === detail.label ? "showing" : "disabled";
        }
        setActiveSub(detail.label);
        showToast(`Subtitle: ${detail.label}`);
      }, 150);
    };
    window.addEventListener("hmh:add-subtitle", onAddSub);
    return () => window.removeEventListener("hmh:add-subtitle", onAddSub);
  }, []);

  const sleepActive = sleepSec > 0;
  useEffect(() => {
    if (!sleepActive) return;
    const t = setInterval(() => {
      setSleepSec((prev) => {
        if (prev <= 1) {
          ref.current?.pause();
          showToast("Sleep Timer: Paused");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [sleepActive]);

  useEffect(() => {
    if (countdown === null || !nextVideo) return;
    if (countdown <= 0) {
      router.push(`/watch/${nextVideo.id}`);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, nextVideo, router]);

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => setIsFs(false));
      return;
    }
    if (isFs) {
      setIsFs(false);
      return;
    }
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => setIsFs(true));
    } else {
      setIsFs(true);
    }
  };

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
        showToast("-10s");
      } else if (k === "arrowright" || k === "l") {
        e.preventDefault();
        v.currentTime = Math.min(v.duration || v.currentTime + 10, v.currentTime + 10);
        showToast("+10s");
      } else if (k === "m") {
        v.muted = !v.muted;
        showToast(v.muted ? "Muted" : "Unmuted");
      } else if (k === "f") {
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const skip = (delta: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || v.currentTime + delta, v.currentTime + delta));
    showToast(delta > 0 ? `+${delta}s` : `${delta}s`);
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    if (ref.current) ref.current.playbackRate = next;
    showToast(`Speed: ${next}x`);
  };

  const selectSub = (label: string) => {
    setActiveSub(label);
    const v = ref.current;
    if (!v) return;
    const tracks = v.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = label && tracks[i].label === label ? "showing" : "disabled";
    }
    showToast(label ? `CC: ${label}` : "CC: Off");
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
      showToast(next ? "Audio Normalized: On" : "Audio Normalized: Off");
    } catch {}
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
      <div ref={containerRef} className={isFs ? "fixed inset-0 z-50 flex items-center justify-center bg-black" : "relative bg-black"}>
        <video
          ref={ref}
          src={streamUrl}
          controls
          autoPlay
          playsInline
          crossOrigin="anonymous"
          className={
            isFs
              ? "h-full w-full bg-black object-contain"
              : "aspect-video max-h-[75vh] w-full bg-black md:h-[calc(100vh-8.5rem)] md:max-h-none"
          }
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

        {/* Short-lived Toast Notification (1.8s) */}
        {toast && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-full bg-black/80 px-4 py-1.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md">
            {toast}
          </div>
        )}

        {/* Top-Right On-Screen Settings Gear & Fullscreen Button (Visible in Mobile & PC Fullscreen too!) */}
        <div className="absolute right-3 top-3 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle Fullscreen"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-sm text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white hover:text-black"
            title="Fullscreen with Settings"
          >
            {isFs ? "✕" : "⛶"}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-label="Playback Settings"
            className={`flex h-9 w-9 items-center justify-center rounded-full text-base ring-1 backdrop-blur-md transition ${
              settingsOpen
                ? "bg-red-600 text-white ring-red-400"
                : "bg-black/65 text-white ring-white/20 hover:bg-white hover:text-black"
            }`}
            title="Playback Settings"
          >
            ⚙️
          </button>
        </div>

        {/* Floating Playback Settings Panel */}
        {settingsOpen && (
          <div className="absolute right-3 top-14 z-30 w-72 space-y-3 rounded-2xl border border-white/15 bg-neutral-900/95 p-4 text-xs text-white shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-bold">Playback Settings</span>
              <button type="button" onClick={() => setSettingsOpen(false)} className="text-neutral-400 hover:text-white">
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => skip(-10)}
                className="rounded-lg bg-white/10 py-2 font-semibold hover:bg-white/20"
              >
                ↺ -10s
              </button>
              <button
                type="button"
                onClick={() => skip(10)}
                className="rounded-lg bg-white/10 py-2 font-semibold hover:bg-white/20"
              >
                +10s ↻
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Playback Speed</label>
              <div className="flex gap-1">
                {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => changeSpeed(s)}
                    className={`flex-1 rounded-lg py-1.5 font-semibold ${
                      speed === s ? "bg-red-600 text-white" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {liveSubs.length > 0 && (
              <div>
                <label className="mb-1 block text-[11px] text-neutral-400">Subtitles (CC)</label>
                <select
                  value={activeSub}
                  onChange={(e) => selectSub(e.target.value)}
                  className="w-full rounded-lg bg-neutral-800 px-2.5 py-2 text-white outline-none"
                >
                  <option value="">💬 CC: Off</option>
                  {liveSubs.map((sub) => (
                    <option key={sub.id} value={sub.label}>
                      💬 {sub.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">Sleep Timer</label>
              <select
                value={sleepSec > 0 ? -1 : 0}
                onChange={(e) => {
                  const mins = Number(e.target.value);
                  if (mins >= 0) {
                    setSleepSec(mins * 60);
                    showToast(mins > 0 ? `Sleep: ${mins}m` : "Sleep: Off");
                  }
                }}
                className="w-full rounded-lg bg-neutral-800 px-2.5 py-2 text-white outline-none"
              >
                {sleepSec > 0 && (
                  <option value={-1}>
                    💤 {Math.floor(sleepSec / 60)}:{String(sleepSec % 60).padStart(2, "0")} remaining
                  </option>
                )}
                <option value={0}>💤 Off</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={toggleNormalize}
                className={`rounded-lg py-2 font-semibold ${
                  normOn ? "bg-emerald-600 text-white" : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"
                }`}
              >
                {normOn ? "🔊 Norm On" : "🔈 Normalize"}
              </button>
              <button
                type="button"
                onClick={togglePiP}
                className="rounded-lg bg-neutral-800 py-2 font-semibold text-neutral-200 hover:bg-neutral-700"
              >
                PiP Mode
              </button>
            </div>
          </div>
        )}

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

      {/* Quick Bottom Bar (Desktop & Mobile) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-neutral-950 px-4 py-3 text-xs text-neutral-300 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:bg-white/15"
          >
            ⚙️ Settings ({speed}x)
          </button>
          {liveSubs.length > 0 && (
            <select
              value={activeSub}
              onChange={(e) => selectSub(e.target.value)}
              aria-label="Subtitle track"
              className="max-w-[160px] rounded-lg border border-emerald-500/40 bg-neutral-900 px-2.5 py-1.5 font-semibold text-emerald-300 outline-none"
            >
              <option value="">💬 CC: Off</option>
              {liveSubs.map((sub) => (
                <option key={sub.id} value={sub.label}>
                  💬 {sub.label}
                </option>
              ))}
            </select>
          )}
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
        </div>

        <div className="flex items-center gap-3">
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
