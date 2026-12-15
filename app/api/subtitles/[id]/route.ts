import { drive } from "@/lib/drive";
import { db } from "@/lib/firebase";
import { canAccessItem, getCurrentUser } from "@/lib/access";

function srtToVtt(srt: string): string {
  const normalized = srt.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (normalized.trimStart().startsWith("WEBVTT")) return normalized;
  const converted = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${converted}`;
}

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  if (id.startsWith("fs_")) {
    const snap = await db.collection("subtitles").doc(id.slice(3)).get();
    if (!snap.exists) return new Response("Subtitle not found", { status: 404 });
    const content = String(snap.data()?.content || "");
    return new Response(srtToVtt(content), {
      headers: {
        "Content-Type": "text/vtt; charset=utf-8",
        "Cache-Control": "private, max-age=3600",
      },
    });
  }
  if (!(await canAccessItem(user, id))) return new Response("Forbidden", { status: 403 });

  const { auth } = drive();
  const { token } = await auth.getAccessToken();
  const up = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!up.ok) return new Response("Subtitle not found", { status: 404 });

  const text = await up.text();
  return new Response(srtToVtt(text), {
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
