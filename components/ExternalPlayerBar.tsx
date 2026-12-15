"use client";
import { useState } from "react";

export default function ExternalPlayerBar({ externalPath }: { externalPath: string }) {
  const [copied, setCopied] = useState(false);

  const getFullUrl = () => {
    if (externalPath.startsWith("http")) return externalPath;
    if (typeof window !== "undefined") return `${window.location.origin}${externalPath}`;
    return externalPath;
  };

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback prompt if clipboard API is unavailable
      window.prompt("Copy this stream link into VLC / IINA:", getFullUrl());
    }
  }

  function openProtocol(scheme: "vlc" | "iina") {
    const full = getFullUrl();
    const target = scheme === "iina"
      ? `iina://weblink?url=${encodeURIComponent(full)}`
      : `vlc://${full}`;
    window.location.href = target;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => openProtocol("iina")}
        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white hover:text-black"
        title="Best on Mac for MKV / AC3 / DTS audio"
      >
        Open in IINA
      </button>
      <button
        type="button"
        onClick={() => openProtocol("vlc")}
        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500 hover:border-orange-500"
        title="Open in VLC Media Player"
      >
        Open in VLC
      </button>
      <button
        type="button"
        onClick={copyLink}
        className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-600 hover:border-red-600"
      >
        {copied ? "✓ Link Copied" : "Copy Stream Link"}
      </button>
    </div>
  );
}
