import { NextResponse } from "next/server";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { addToPlaylist, createPlaylist, deletePlaylist, listPlaylists, removeFromPlaylist } from "@/lib/playlists";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  return NextResponse.json({ playlists: await listPlaylists(user.username) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "Playlist name required" }, { status: 400 });
  const playlist = await createPlaylist(user.username, name);
  return NextResponse.json({ playlist });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const playlistId = typeof body.playlistId === "string" ? body.playlistId : "";
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  if (!playlistId || !fileId) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

  if (body.action === "remove") {
    await removeFromPlaylist(playlistId, user.username, fileId);
    return NextResponse.json({ ok: true });
  }

  if (!(await canAccessItem(user, fileId))) return new NextResponse("Forbidden", { status: 403 });
  const playlist = await addToPlaylist(playlistId, user.username, {
    fileId,
    fileName: typeof body.fileName === "string" ? body.fileName : "Video",
  });
  return NextResponse.json({ playlist });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await deletePlaylist(id, user.username);
  return NextResponse.json({ ok: true });
}
