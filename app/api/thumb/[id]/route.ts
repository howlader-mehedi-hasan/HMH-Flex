import { drive } from "@/lib/drive";
import { canAccessItem, getCurrentUser } from "@/lib/access";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });

  const { id } = await ctx.params;
  if (!(await canAccessItem(user, id))) return new Response(null, { status: 403 });

  const { drive: d, auth } = drive();
  const m = await d.files.get({ fileId: id, fields: "thumbnailLink" });
  const size = new URL(_.url).searchParams.get("s") === "l" ? 1600 : 640;
  const link = m.data.thumbnailLink?.replace(/=s\d+$/, `=s${size}`);
  if (!link) return new Response(null, { status: 404 });
  const { token } = await auth.getAccessToken();
  const up = await fetch(link, { headers: { Authorization: `Bearer ${token}` } });
  if (!up.ok) return new Response(null, { status: 404 });
  return new Response(up.body, {
    headers: { "Content-Type": up.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
