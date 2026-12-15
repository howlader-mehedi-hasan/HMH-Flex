import { drive } from "@/lib/drive";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { verifyStreamToken } from "@/lib/stream-token";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const st = new URL(req.url).searchParams.get("st");

  if (st) {
    if (!verifyStreamToken(id, st)) return new Response("Unauthorized", { status: 401 });
  } else {
    const user = await getCurrentUser();
    if (!user) return new Response("Unauthorized", { status: 401 });
    if (!(await canAccessItem(user, id))) return new Response("Forbidden", { status: 403 });
  }

  const { drive: d, auth } = drive();
  const meta = await d.files.get({ fileId: id, fields: "size,mimeType" });
  const { token } = await auth.getAccessToken();
  const range = req.headers.get("range");
  const up = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: { Authorization: `Bearer ${token}`, ...(range ? { Range: range } : {}) },
  });
  const h = new Headers({
    "Content-Type": meta.data.mimeType ?? "video/mp4",
    "Accept-Ranges": "bytes",
  });
  for (const k of ["content-length", "content-range"]) {
    const v = up.headers.get(k);
    if (v) h.set(k, v);
  }
  return new Response(up.body, { status: up.status, headers: h });
}
