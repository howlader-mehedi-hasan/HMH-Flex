"use client";
import { useState } from "react";
import Link from "next/link";

type Folder = { id: string; name: string };
type Item = {
  id: string;
  file: File;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
};

const fmtSize = (bytes: number) => {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export default function UploadClient({
  initialFolders,
  rootFolderId,
}: {
  initialFolders: Folder[];
  rootFolderId: string;
}) {
  const [folders, setFolders] = useState<Folder[]>(initialFolders);
  const [targetFolder, setTargetFolder] = useState<string>(initialFolders[0]?.id || rootFolderId);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [queue, setQueue] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function createFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setErr("");
    setCreatingFolder(true);
    const r = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim(), parentId: rootFolderId }),
    });
    const d = await r.json().catch(() => ({}));
    setCreatingFolder(false);
    if (!r.ok || !d.folder?.id) {
      setErr(d.error || "Failed to create folder");
      return;
    }
    const created: Folder = { id: d.folder.id, name: d.folder.name };
    setFolders((f) => [...f, created]);
    setTargetFolder(created.id);
    setNewFolderName("");
  }

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const next: Item[] = Array.from(files).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      progress: 0,
      status: "queued",
    }));
    setQueue((q) => [...q, ...next]);
  }

  function uploadOne(item: Item, folderId: string): Promise<void> {
    return new Promise(async (resolve) => {
      setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, status: "uploading", error: undefined } : x)));
      const initRes = await fetch("/api/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.file.name,
          mimeType: item.file.type || "video/mp4",
          size: item.file.size,
          folderId,
        }),
      });
      const initData = await initRes.json().catch(() => ({}));
      if (!initRes.ok || !initData.uploadUrl) {
        setQueue((q) =>
          q.map((x) => (x.id === item.id ? { ...x, status: "error", error: initData.error || "Init failed" } : x)),
        );
        resolve();
        return;
      }

      const xhr = new XMLHttpRequest();
      xhr.open("PUT", initData.uploadUrl, true);
      xhr.setRequestHeader("Content-Type", item.file.type || "video/mp4");

      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const pct = Math.round((ev.loaded / ev.total) * 100);
        setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, progress: pct } : x)));
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, progress: 100, status: "done" } : x)));
        } else {
          setQueue((q) =>
            q.map((x) => (x.id === item.id ? { ...x, status: "error", error: `HTTP ${xhr.status}` } : x)),
          );
        }
        resolve();
      };

      xhr.onerror = () => {
        setQueue((q) =>
          q.map((x) => (x.id === item.id ? { ...x, status: "error", error: "Network/CORS error" } : x)),
        );
        resolve();
      };

      xhr.send(item.file);
    });
  }

  async function startUploads() {
    if (busy) return;
    setBusy(true);
    for (const item of queue) {
      if (item.status === "queued" || item.status === "error") {
        await uploadOne(item, targetFolder);
      }
    }
    setBusy(false);
  }

  return (
    <div className="space-y-8">
      {err && <div className="rounded bg-red-950/80 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/40">{err}</div>}

      <section className="rounded-lg bg-neutral-900 p-6 ring-1 ring-white/10">
        <h2 className="mb-4 text-lg font-bold">1. Destination Folder</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs uppercase tracking-wider text-neutral-400">Select Drive Folder</label>
            <select
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              disabled={busy}
              className="w-full rounded bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
            >
              <option value={rootFolderId}>Main Media Root</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <form onSubmit={createFolder}>
            <label className="mb-1.5 block text-xs uppercase tracking-wider text-neutral-400">Or Create New Folder</label>
            <div className="flex gap-2">
              <input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Anime or Bangla Natok"
                disabled={busy || creatingFolder}
                className="flex-1 rounded bg-neutral-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
              />
              <button
                disabled={busy || creatingFolder || !newFolderName.trim()}
                className="rounded border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white hover:text-black disabled:opacity-40"
              >
                {creatingFolder ? "Creating..." : "+ Create"}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="rounded-lg bg-neutral-900 p-6 ring-1 ring-white/10">
        <h2 className="mb-4 text-lg font-bold">2. Select Video Files</h2>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-white/20 bg-neutral-950/60 px-6 py-12 text-center transition hover:border-red-500"
        >
          <span className="text-4xl">☁️</span>
          <p className="mt-3 text-sm font-semibold">Drag & drop videos here, or click to browse</p>
          <p className="mt-1 text-xs text-neutral-400">Direct resumable upload to your 5 TB Google Drive</p>
          <input
            type="file"
            accept="video/*,.mkv,.mp4,.webm,.mov,.avi"
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </label>

        {queue.length > 0 && (
          <div className="mt-6 space-y-3">
            {queue.map((item) => (
              <div key={item.id} className="rounded bg-neutral-800 p-4">
                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="truncate font-medium">{item.file.name}</span>
                  <span className="shrink-0 text-xs text-neutral-400">
                    {fmtSize(item.file.size)} •{" "}
                    {item.status === "done" && <span className="text-emerald-400">Uploaded</span>}
                    {item.status === "uploading" && <span className="text-red-400">{item.progress}%</span>}
                    {item.status === "queued" && "Queued"}
                    {item.status === "error" && <span className="text-red-400">{item.error}</span>}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-700">
                  <div
                    className={`h-full transition-all duration-200 ${item.status === "done" ? "bg-emerald-500" : "bg-red-600"}`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setQueue((q) => q.filter((x) => x.status === "uploading"))}
                disabled={busy}
                className="text-xs text-neutral-400 hover:text-white disabled:opacity-40"
              >
                Clear finished / queued
              </button>
              <div className="flex gap-3">
                <Link href={`/folder/${targetFolder}`} className="rounded border border-white/20 px-4 py-2 text-sm hover:bg-white hover:text-black">
                  Open Folder →
                </Link>
                <button
                  onClick={startUploads}
                  disabled={busy || !queue.some((x) => x.status === "queued" || x.status === "error")}
                  className="rounded bg-red-600 px-6 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-40"
                >
                  {busy ? "Uploading..." : "Start Upload"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
