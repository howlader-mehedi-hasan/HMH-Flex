import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { listFolder, isFolder, clean } from "@/lib/drive";

type CachedEntry = {
  id: string;
  name: string;
  cleanName: string;
  folderName: string;
  isFolder: boolean;
  rootFolderId: string;
};

let cache: { items: CachedEntry[]; exp: number } | null = null;

async function getIndex(): Promise<CachedEntry[]> {
  if (cache && cache.exp > Date.now()) return cache.items;

  const root = await listFolder();
  const entries: CachedEntry[] = [];

  for (const f of root) {
    if (!f.id || !f.name) continue;
    const folder = isFolder(f.mimeType);
    entries.push({
      id: f.id,
      name: f.name,
      cleanName: clean(f.name),
      folderName: folder ? "Collection" : "Root",
      isFolder: folder,
      rootFolderId: f.id,
    });
  }

  const topFolders = root.filter((f) => isFolder(f.mimeType) && f.id && f.name);
  const childrenLists = await Promise.all(
    topFolders.map(async (tf) => ({
      parentId: tf.id!,
      parentName: tf.name!,
      children: await listFolder(tf.id!).catch(() => []),
    })),
  );

  for (const group of childrenLists) {
    for (const c of group.children) {
      if (!c.id || !c.name) continue;
      entries.push({
        id: c.id,
        name: c.name,
        cleanName: clean(c.name),
        folderName: group.parentName,
        isFolder: isFolder(c.mimeType),
        rootFolderId: group.parentId,
      });
    }
  }

  cache = { items: entries, exp: Date.now() + 60_000 };
  return entries;
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  if (!q) return NextResponse.json({ results: [] });

  const all = await getIndex();
  const allowed = new Set(user.allowedFolderIds);
  const visible =
    user.role === "admin"
      ? all
      : all.filter((item) => allowed.has(item.rootFolderId));

  const results = visible
    .filter((item) => item.cleanName.toLowerCase().includes(q) || item.folderName.toLowerCase().includes(q))
    .slice(0, 12);

  return NextResponse.json({ results });
}
