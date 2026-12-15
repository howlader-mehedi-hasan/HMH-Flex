import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import Card from "@/components/Card";
import Row from "@/components/Row";
import WatchlistBtn from "@/components/WatchlistBtn";
import TrailerModal from "@/components/TrailerModal";
import GenreFilter from "@/components/GenreFilter";
import { listFolder, isFolder, clean } from "@/lib/drive";
import { pickHero } from "@/lib/media-utils";
import { getCurrentUser } from "@/lib/access";
import { listRecentProgress } from "@/lib/progress";
import { listWatchlist } from "@/lib/watchlist";
import { lookupTmdb, type TmdbMeta } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const root = await listFolder();
  const allowedSet = new Set(user.allowedFolderIds);
  const allFolders = root.filter((f) => isFolder(f.mimeType));
  const visibleFolders = user.role === "admin" ? allFolders : allFolders.filter((f) => f.id && allowedSet.has(f.id));

  const [rows, recent, watchlist] = await Promise.all([
    Promise.all(visibleFolders.map(async (f) => ({ f, items: (await listFolder(f.id!)).slice(0, 20) }))),
    listRecentProgress(user.username, 12),
    listWatchlist(user.username),
  ]);

  const savedIds = new Set(watchlist.map((w) => w.fileId));
  const nonEmptyRows = rows.filter((r) => r.items.length);
  const loose = user.role === "admin" ? root.filter((f) => !isFolder(f.mimeType)) : [];
  const firstVideo = (items: { id?: string | null; mimeType?: string | null }[]) => items.find((i) => !isFolder(i.mimeType))?.id;

  const pool = [...loose, ...nonEmptyRows.flatMap((r) => r.items.filter((i) => !isFolder(i.mimeType)))];
  const hero = pickHero(pool);
  const heroMeta = hero?.name ? await lookupTmdb(hero.name, true) : null;

  const metaMap = new Map<string, TmdbMeta>();
  if (process.env.TMDB_API_KEY?.trim()) {
    const sample = pool.slice(0, 30).filter((v) => v.id && v.name);
    const resolved = await Promise.all(
      sample.map(async (v) => ({ id: v.id!, meta: await lookupTmdb(v.name!, false) })),
    );
    for (const r of resolved) {
      if (r.meta) metaMap.set(r.id, r.meta);
    }
  }

  return (
    <>
      <Nav user={user} />
      {hero && (
        <section className="relative h-[56vh] min-h-[340px] w-full overflow-hidden md:h-[70vh] md:min-h-[440px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroMeta?.backdropUrl || `/api/thumb/${hero.id}?s=l`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/45 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#141414] to-transparent" />
          <div className="hero-overlay fadein absolute bottom-14 left-4 right-4 max-w-xl text-white md:bottom-20 md:left-12 md:right-auto">
            {heroMeta && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                {heroMeta.rating && <span className="rounded bg-amber-500/25 px-2 py-0.5 text-amber-300">★ {heroMeta.rating}</span>}
                {heroMeta.year && <span className="text-neutral-300">{heroMeta.year}</span>}
                {heroMeta.genres.map((g) => (
                  <span key={g} className="rounded-full bg-white/15 px-2 py-0.5 text-neutral-200">{g}</span>
                ))}
              </div>
            )}
            <h1 className="mb-3 text-2xl font-black leading-tight text-white drop-shadow-lg sm:text-4xl md:text-6xl">
              {heroMeta?.title || clean(hero.name ?? "")}
            </h1>
            {heroMeta?.overview && (
              <p className="mb-4 line-clamp-2 text-xs text-neutral-200 sm:text-sm">{heroMeta.overview}</p>
            )}
            <div className="flex flex-wrap gap-3">
              <Link href={`/watch/${hero.id}`} className="flex items-center gap-2 rounded bg-white px-7 py-2.5 text-base font-bold text-black transition hover:bg-white/80 sm:text-lg">▶ Play</Link>
              {hero.id && (
                <>
                  <WatchlistBtn
                    fileId={hero.id}
                    fileName={hero.name ?? ""}
                    mimeType={hero.mimeType}
                    initialSaved={savedIds.has(hero.id)}
                  />
                  <TrailerModal
                    fileId={hero.id}
                    rawName={hero.name ?? ""}
                    cleanName={clean(hero.name ?? "")}
                    initialMeta={heroMeta}
                  />
                </>
              )}
            </div>
          </div>
        </section>
      )}
      <main className={`relative z-10 space-y-8 px-4 pb-20 md:px-12 ${hero ? "-mt-10 md:-mt-14" : "pt-24 md:pt-28"}`}>
        <GenreFilter
          items={pool.filter((v) => v.id && v.name && metaMap.has(v.id)).map((v) => ({
            id: v.id!,
            name: v.name!,
            mimeType: v.mimeType || "video/mp4",
            meta: metaMap.get(v.id!)!,
          }))}
          savedIdsList={Array.from(savedIds)}
        />
        {recent.length > 0 && (
          <div id="continue-watching" className="scroll-mt-24">
            <Row title="Continue Watching">
              {recent.map((p) => (
                <Card key={p.fileId} f={{ id: p.fileId, name: p.fileName || "Resume Video", mimeType: "video/mp4" }} savedIds={savedIds} meta={metaMap.get(p.fileId)} progressPct={p.duration > 0 ? Math.round((p.position / p.duration) * 100) : 10} />
              ))}
            </Row>
          </div>
        )}
        {watchlist.length > 0 && (
          <div id="my-list" className="scroll-mt-24">
            <Row title="My List">
              {watchlist.map((w) => (
                <Card key={w.fileId} f={{ id: w.fileId, name: w.fileName, mimeType: w.mimeType }} savedIds={savedIds} meta={metaMap.get(w.fileId)} />
              ))}
            </Row>
          </div>
        )}
        {nonEmptyRows.length > 0 && (
          <div id="collections" className="scroll-mt-24">
            <Row title="Collections">
              {nonEmptyRows.map(({ f, items }) => <Card key={f.id} f={f} cover={firstVideo(items)} />)}
            </Row>
          </div>
        )}
        {loose.length > 0 && <Row title="Videos">{loose.map((i) => <Card key={i.id} f={i} savedIds={savedIds} meta={i.id ? metaMap.get(i.id) : null} />)}</Row>}
        {nonEmptyRows.map(({ f, items }) => (
          <Row key={f.id} title={f.name!} href={`/folder/${f.id}`}>
            {items.map((i) => <Card key={i.id} f={i} savedIds={savedIds} meta={i.id ? metaMap.get(i.id) : null} />)}
          </Row>
        ))}
        {!hero && recent.length === 0 && nonEmptyRows.length === 0 && (
          <div className="rounded-lg bg-neutral-900 p-8 text-center text-neutral-400">
            No folders assigned to your account yet. Ask the admin to grant access.
          </div>
        )}
      </main>
    </>
  );
}
