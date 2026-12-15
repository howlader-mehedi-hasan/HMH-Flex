import { NextResponse } from "next/server";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { getProgress, saveProgress } from "@/lib/progress";
import { recordWatchSession } from "@/lib/logs";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const fileId = new URL(req.url).searchParams.get("fileId");
  if (!fileId) return NextResponse.json({ position: 0 });
  if (!(await canAccessItem(user, fileId))) return new NextResponse("Forbidden", { status: 403 });

  const rec = await getProgress(user.username, fileId);
  return NextResponse.json({ position: rec?.position ?? 0, duration: rec?.duration ?? 0 });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  if (!fileId) return new NextResponse("Missing fileId", { status: 400 });
  if (!(await canAccessItem(user, fileId))) return new NextResponse("Forbidden", { status: 403 });

  const fileName = typeof body.fileName === "string" ? body.fileName : "";
  const position = Number(body.position) || 0;
  const duration = Number(body.duration) || 0;
  const ended = Boolean(body.ended);
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const watchedSeconds = Number(body.watchedSeconds) || 0;

  await Promise.all([
    saveProgress({ uid: user.username, fileId, fileName, position, duration, ended }),
    sessionId && watchedSeconds > 0
      ? recordWatchSession({
          sessionId,
          uid: user.username,
          fileId,
          fileName,
          watchedSeconds,
          lastPosition: position,
          duration,
        })
      : Promise.resolve(),
  ]);

  return NextResponse.json({ ok: true });
}


export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { db } = await import("@/lib/firebase");
  const fileId = new URL(req.url).searchParams.get("fileId");
  if (fileId) {
    await db.collection("progress").doc(`${user.username}_${fileId}`).delete().catch(() => {});
  } else {
    const snap = await db.collection("progress").where("uid", "==", user.username).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
  return NextResponse.json({ ok: true });
}
