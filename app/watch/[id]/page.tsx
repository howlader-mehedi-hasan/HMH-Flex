import Link from "next/link";
import { redirect } from "next/navigation";
import Player from "@/components/Player";
import ExternalPlayerBar from "@/components/ExternalPlayerBar";
import WatchlistBtn from "@/components/WatchlistBtn";
import WatchPartyBtn from "@/components/WatchPartyBtn";
import AddToPlaylistBtn from "@/components/AddToPlaylistBtn";
import SubtitleStudio from "@/components/SubtitleStudio";
import { fileInfo, listFolder, listSubtitles, isFolder, clean } from "@/lib/drive";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { getProgress } from "@/lib/progress";
import { isInWatchlist } from "@/lib/watchlist";
import { buildExternalStreamUrl, buildStreamUrl } from "@/lib/stream-token";
import { listFirestoreSubtitles } from "@/lib/subtitles-ai";

export const dynamic = "force-dynamic";

export default async function Watch({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!(await canAccessItem(user, id))) redirect("/");

  const [f, prog, saved] = await Promise.all([
    fileInfo(id),
    getProgress(user.username, id),
    isInWatchlist(user.username, id),
  ]);

  const parentId = f.parents?.[0];
  const back = parentId ? `/folder/${parentId}` : "/";
  const title = clean(f.name ?? "");
  const baseName = (f.name ?? "").replace(/\.[a-z0-9]{2,4}$/i, "").toLowerCase();

  let nextVideo: { id: string; name: string } | null = null;
  let episodes: { id: string; name: string }[] = [];
  let subtitles: { id: string; label: string }[] = [];

  if (parentId) {
    const [siblings, subs] = await Promise.all([
      listFolder(parentId).catch(() => []),
      listSubtitles(parentId).catch(() => []),
    ]);
    const videos = siblings.filter((s) => !isFolder(s.mimeType) && s.id);
    episodes = videos.map((v) => ({ id: v.id!, name: clean(v.name ?? "Video") }));
    const idx = videos.findIndex((v) => v.id === id);
    if (idx >= 0 && idx + 1 < videos.length) {
      const nxt = videos[idx + 1];
      if (nxt.id) nextVideo = { id: nxt.id, name: clean(nxt.name ?? "Next Video") };
    }

    const matching = subs.filter((s) => (s.name ?? "").toLowerCase().startsWith(baseName));
    const chosen = matching.length > 0 ? matching : subs;
    subtitles = chosen
      .filter((s) => s.id && s.name)
      .map((s) => ({ id: s.id!, label: s.name! }));
  }
  const fsSubs = await listFirestoreSubtitles(id).catch(() => []);
  subtitles = [...subtitles, ...fsSubs.map((s) => ({ id: s.id, label: s.name }))];

  const streamUrl = buildStreamUrl(id);
  const externalPath = buildExternalStreamUrl(id);

  return (
    <main className="watch-stage min-h-screen bg-black text-white">
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link href={back} className="text-2xl text-white hover:text-red-500">←</Link>
          <h1 className="truncate text-lg font-semibold text-white">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WatchlistBtn fileId={id} fileName={f.name ?? title} mimeType={f.mimeType} initialSaved={saved} />
          <SubtitleStudio videoId={id} videoTitle={title} existingSubtitles={subtitles} />
          <AddToPlaylistBtn fileId={id} fileName={f.name ?? title} />
          <WatchPartyBtn fileId={id} fileName={title} />
          <ExternalPlayerBar externalPath={externalPath} />
        </div>
      </div>
      <Player
        id={id}
        name={title}
        streamUrl={streamUrl}
        initialPos={prog?.position ?? 0}
        subtitles={subtitles}
        nextVideo={nextVideo}
        episodes={episodes}
      />
    </main>
  );
}
