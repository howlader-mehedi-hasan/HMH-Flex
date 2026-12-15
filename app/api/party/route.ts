import { NextResponse } from "next/server";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { createParty } from "@/lib/party";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const body = await req.json().catch(() => ({}));
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  if (!fileId) return NextResponse.json({ error: "Missing fileId" }, { status: 400 });
  if (!(await canAccessItem(user, fileId))) return new NextResponse("Forbidden", { status: 403 });

  const room = await createParty({
    fileId,
    fileName: typeof body.fileName === "string" ? body.fileName : "Movie Night",
    hostUsername: user.username,
  });
  return NextResponse.json({ roomId: room.roomId });
}
