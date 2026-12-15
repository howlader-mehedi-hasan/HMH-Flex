import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import FolderGrid from "./FolderGrid";
import { listFolder, folderName } from "@/lib/drive";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { listWatchlist } from "@/lib/watchlist";

export const dynamic = "force-dynamic";

export default async function Folder({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!(await canAccessItem(user, id))) redirect("/");

  const [items, name, watchlist] = await Promise.all([
    listFolder(id),
    folderName(id),
    listWatchlist(user.username),
  ]);
  const savedIdsList = watchlist.map((w) => w.fileId);
  const cover = items.find((i) => i.mimeType !== "application/vnd.google-apps.folder")?.id;
  return (
    <>
      <Nav user={user} />
      <main className="px-4 pb-20 pt-24 md:px-12 md:pt-28">
        <h1 className="fadein mb-4 text-2xl font-black tracking-tight sm:mb-6 sm:text-4xl">{name}</h1>
        {items.length === 0 ? (
          <p className="text-neutral-400">Nothing here yet.</p>
        ) : (
          <FolderGrid
            items={items.map((i) => ({ id: i.id, name: i.name, mimeType: i.mimeType, size: i.size }))}
            cover={cover}
            savedIdsList={savedIdsList}
          />
        )}
      </main>
    </>
  );
}
