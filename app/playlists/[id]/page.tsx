import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import Card from "@/components/Card";
import { getCurrentUser } from "@/lib/access";
import { getPlaylist } from "@/lib/playlists";
import { listWatchlist } from "@/lib/watchlist";

export const dynamic = "force-dynamic";

export default async function PlaylistDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const [pl, wl] = await Promise.all([getPlaylist(id), listWatchlist(user.username)]);
  if (!pl || pl.uid !== user.username) redirect("/playlists");
  const savedIds = new Set(wl.map((w) => w.fileId));

  return (
    <>
      <Nav user={user} />
      <main className="px-4 pb-24 pt-24 md:px-12 md:pt-28">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black md:text-4xl">🎶 {pl.name}</h1>
            <p className="text-xs text-neutral-400">{pl.items.length} videos</p>
          </div>
          <div className="flex gap-2">
            {pl.items[0] && (
              <Link href={`/watch/${pl.items[0].fileId}`} className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700">
                ▶ Play First
              </Link>
            )}
            <Link href="/playlists" className="rounded-lg border border-white/20 px-4 py-2 text-xs hover:bg-white hover:text-black">
              ← All Playlists
            </Link>
          </div>
        </div>
        {pl.items.length === 0 ? (
          <p className="text-sm text-neutral-400">No videos in this playlist yet. Add videos from any Watch page.</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-x-4 sm:gap-y-10">
            {pl.items.map((item) => (
              <Card key={item.fileId} f={{ id: item.fileId, name: item.fileName, mimeType: "video/mp4" }} wide savedIds={savedIds} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
