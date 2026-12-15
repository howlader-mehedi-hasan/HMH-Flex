"use client";
import { useState } from "react";
import type { SubtitleTrack } from "./Player";

type OpenSubResult = { fileId: number; fileName: string; language: string; downloads: number };

const SEARCH_LANGS = [
  { label: "All Languages", code: "all" },
  { label: "English", code: "en" },
  { label: "Bengali (বাংলা)", code: "bn" },
  { label: "Hindi (हिन्दी)", code: "hi" },
  { label: "Arabic (العربية)", code: "ar" },
  { label: "Spanish (Español)", code: "es" },
];

const AI_LANGS = [
  { label: "Bengali (বাংলা)", name: "Bengali", code: "bn" },
  { label: "English", name: "English", code: "en" },
  { label: "Hindi (हिन्दी)", name: "Hindi", code: "hi" },
  { label: "Arabic (العربية)", name: "Arabic", code: "ar" },
  { label: "Spanish (Español)", name: "Spanish", code: "es" },
  { label: "Japanese (日本語)", name: "Japanese", code: "ja" },
];

export default function SubtitleStudio({
  videoId,
  videoTitle,
  existingSubtitles,
}: {
  videoId: string;
  videoTitle: string;
  existingSubtitles: SubtitleTrack[];
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"search" | "translate" | "paste">("search");

  const [subsList, setSubsList] = useState<SubtitleTrack[]>(existingSubtitles);
  const [query, setQuery] = useState(videoTitle);
  const [searchLang, setSearchLang] = useState("all");
  const [results, setResults] = useState<OpenSubResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [infoMsg, setInfoMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | number | null>(null);

  const [selectedSubId, setSelectedSubId] = useState(existingSubtitles[0]?.id || "");
  const [targetLangIdx, setTargetLangIdx] = useState(0);
  const [provider, setProvider] = useState<"auto" | "groq" | "gemini">("auto");
  const [pastedSrt, setPastedSrt] = useState("");

  function attachLive(sub: { id?: string | null; name?: string | null }) {
    if (!sub?.id || !sub?.name) return;
    const track: SubtitleTrack = { id: sub.id, label: sub.name };
    setSubsList((prev) => (prev.some((x) => x.id === track.id) ? prev : [...prev, track]));
    if (!selectedSubId) setSelectedSubId(track.id);
    window.dispatchEvent(new CustomEvent("hmh:add-subtitle", { detail: track }));
  }

  async function searchOnline(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setInfoMsg("");
    setSearching(true);
    const r = await fetch(`/api/subtitles/manage?query=${encodeURIComponent(query)}&lang=${encodeURIComponent(searchLang)}`);
    const d = await r.json().catch(() => ({}));
    setSearching(false);
    if (d.message) setInfoMsg(d.message);
    if (d.error) setErr(d.error);
    setResults(d.results ?? []);
  }

  async function addRawSubtitle(fileId: number, rawLang: string) {
    setErr("");
    setInfoMsg("");
    setBusyId(fileId);
    const r = await fetch("/api/subtitles/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId,
        openSubFileId: fileId,
        targetLang: "",
        langCode: rawLang || "sub",
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusyId(null);
    if (!r.ok) {
      setErr(d.error || "Failed to add subtitle");
      return;
    }
    attachLive(d.subtitle);
    setInfoMsg(`✓ "${d.subtitle?.name}" added & live on your video!`);
  }

  async function translateFromOpenSub(fileId: number) {
    setErr("");
    setInfoMsg("");
    setBusyId(fileId);
    const lang = AI_LANGS[targetLangIdx];
    const r = await fetch("/api/subtitles/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId,
        openSubFileId: fileId,
        targetLang: lang.name,
        langCode: lang.code,
        provider,
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusyId(null);
    if (!r.ok) {
      setErr(d.error || "Translation failed");
      return;
    }
    attachLive(d.subtitle);
    setInfoMsg(`✓ Translated "${d.subtitle?.name}" & live on your video!`);
  }

  async function translateExisting() {
    if (!selectedSubId) return;
    setErr("");
    setInfoMsg("");
    setBusyId("drive");
    const lang = AI_LANGS[targetLangIdx];
    const r = await fetch("/api/subtitles/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId,
        driveSubtitleId: selectedSubId,
        targetLang: lang.name,
        langCode: lang.code,
        provider,
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusyId(null);
    if (!r.ok) {
      setErr(d.error || "Translation failed");
      return;
    }
    attachLive(d.subtitle);
    setInfoMsg(`✓ Translated "${d.subtitle?.name}" & live on your video!`);
  }

  async function savePasted() {
    if (!pastedSrt.trim()) return;
    setErr("");
    setInfoMsg("");
    setBusyId("paste");
    const r = await fetch("/api/subtitles/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId,
        srtText: pastedSrt,
        targetLang: "",
        langCode: "custom",
      }),
    });
    const d = await r.json().catch(() => ({}));
    setBusyId(null);
    if (!r.ok) {
      setErr(d.error || "Failed to save subtitle");
      return;
    }
    attachLive(d.subtitle);
    setPastedSrt("");
    setInfoMsg(`✓ "${d.subtitle?.name}" added & live on your video!`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 hover:border-emerald-600"
      >
        💬 Subtitles
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-neutral-900 p-6 text-white shadow-2xl ring-1 ring-white/15"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black">💬 Subtitle Studio</h2>
                <p className="text-[11px] text-neutral-400">Add subtitles live without interrupting playback</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-neutral-400 hover:text-white">
                ✕
              </button>
            </div>

            <div className="mb-4 flex flex-wrap gap-2 border-b border-white/10 pb-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setTab("search"); setErr(""); setInfoMsg(""); }}
                className={`rounded-lg px-3.5 py-1.5 ${tab === "search" ? "bg-red-600 text-white" : "bg-neutral-800 text-neutral-300"}`}
              >
                🔍 Search Subtitles
              </button>
              <button
                type="button"
                onClick={() => { setTab("translate"); setErr(""); setInfoMsg(""); }}
                className={`rounded-lg px-3.5 py-1.5 ${tab === "translate" ? "bg-red-600 text-white" : "bg-neutral-800 text-neutral-300"}`}
              >
                🌐 AI Translate
              </button>
              <button
                type="button"
                onClick={() => { setTab("paste"); setErr(""); setInfoMsg(""); }}
                className={`rounded-lg px-3.5 py-1.5 ${tab === "paste" ? "bg-red-600 text-white" : "bg-neutral-800 text-neutral-300"}`}
              >
                📄 Paste / Upload .SRT
              </button>
            </div>

            {err && <div className="mb-3 rounded-lg bg-red-950/80 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/40">{err}</div>}
            {infoMsg && <div className="mb-3 rounded-lg bg-emerald-950/80 px-3 py-2 text-xs text-emerald-300 ring-1 ring-emerald-500/40">{infoMsg}</div>}

            {/* TAB 1: PURE SUBTITLE SEARCH (ALL LANGUAGES, NO AI CLUTTER) */}
            {tab === "search" && (
              <div className="space-y-4">
                <form onSubmit={searchOnline} className="flex flex-wrap gap-2">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Movie / Episode name..."
                    className="min-w-[180px] flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none focus:ring-1 focus:ring-red-500"
                  />
                  <select
                    value={searchLang}
                    onChange={(e) => setSearchLang(e.target.value)}
                    className="rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none"
                  >
                    {SEARCH_LANGS.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>
                  <button
                    disabled={searching}
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {searching ? "Searching..." : "Search"}
                  </button>
                </form>

                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {results.map((r) => (
                    <div key={r.fileId} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-800 px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">{r.fileName}</p>
                        <p className="mt-0.5 text-[11px] text-neutral-400">
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-bold uppercase text-white">{r.language}</span>
                          <span className="ml-2">{r.downloads} downloads</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => addRawSubtitle(r.fileId, r.language)}
                        className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                      >
                        {busyId === r.fileId ? "Adding..." : "+ Add Subtitle"}
                      </button>
                    </div>
                  ))}
                  {results.length === 0 && !searching && (
                    <p className="py-4 text-center text-xs text-neutral-500">
                      Click Search to find subtitles in all available languages.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: DEDICATED AI TRANSLATE */}
            {tab === "translate" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-neutral-400">Translate To</label>
                    <select
                      value={targetLangIdx}
                      onChange={(e) => setTargetLangIdx(Number(e.target.value))}
                      className="w-full rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none"
                    >
                      {AI_LANGS.map((l, idx) => (
                        <option key={l.code} value={idx}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-neutral-400">AI Engine</label>
                    <select
                      value={provider}
                      onChange={(e) => setProvider(e.target.value as "auto" | "groq" | "gemini")}
                      className="w-full rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="auto">Auto (Groq / Gemini)</option>
                      <option value="groq">Groq</option>
                      <option value="gemini">Google Gemini</option>
                    </select>
                  </div>
                </div>

                {subsList.length > 0 && (
                  <div className="space-y-2 rounded-xl bg-neutral-950/60 p-3 ring-1 ring-white/10">
                    <p className="text-xs font-semibold text-neutral-300">Translate existing Drive subtitle:</p>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={selectedSubId}
                        onChange={(e) => setSelectedSubId(e.target.value)}
                        className="flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-xs text-white outline-none"
                      >
                        {subsList.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={translateExisting}
                        className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
                      >
                        {busyId === "drive" ? "Translating..." : `Translate → ${AI_LANGS[targetLangIdx].code.toUpperCase()}`}
                      </button>
                    </div>
                  </div>
                )}

                {results.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-neutral-300">Or translate from OpenSubtitles search results:</p>
                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                      {results.map((r) => (
                        <div key={r.fileId} className="flex items-center justify-between gap-2 rounded-lg bg-neutral-800 px-3 py-2 text-xs">
                          <span className="truncate">{r.fileName}</span>
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => translateFromOpenSub(r.fileId)}
                            className="shrink-0 rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-40"
                          >
                            {busyId === r.fileId ? "..." : `AI → ${AI_LANGS[targetLangIdx].code.toUpperCase()}`}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PASTE / UPLOAD .SRT */}
            {tab === "paste" && (
              <div className="space-y-3">
                <input
                  type="file"
                  accept=".srt,.vtt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setPastedSrt(await f.text());
                  }}
                  className="block w-full text-xs text-neutral-300"
                />
                <textarea
                  value={pastedSrt}
                  onChange={(e) => setPastedSrt(e.target.value)}
                  rows={5}
                  placeholder="Paste .srt content here..."
                  className="w-full rounded-lg bg-neutral-800 p-3 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  disabled={busyId !== null || !pastedSrt.trim()}
                  onClick={savePasted}
                  className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                >
                  {busyId === "paste" ? "Adding..." : "+ Add Subtitle to Video"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
