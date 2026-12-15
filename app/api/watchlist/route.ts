import { NextResponse } from "next/server";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { listWatchlist, toggleWatchlist } from "@/lib/watchlist";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  return NextResponse.json({ items: await listWatchlist(user.username) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const body = await req.json().catch(() => ({}));
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  if (!fileId) return NextResponse.json({ error: "Missing fileId" }, { status: 400 });
  if (!(await canAccessItem(user, fileId))) return new NextResponse("Forbidden", { status: 403 });

  const saved = await toggleWatchlist({
    uid: user.username,
    fileId,
    fileName: typeof body.fileName === "string" ? body.fileName : "",
    mimeType: typeof body.mimeType === "string" ? body.mimeType : "video/mp4",
  });
  return NextResponse.json({ saved });
}
