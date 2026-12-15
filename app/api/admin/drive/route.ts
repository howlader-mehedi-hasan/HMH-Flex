import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { drive, getDriveQuota, listFolder } from "@/lib/drive";

async function requireAdmin() {
  const u = await getCurrentUser();
  return u && u.role === "admin" ? u : null;
}

export async function GET(req: Request) {
  if (!(await requireAdmin())) return new NextResponse("Forbidden", { status: 403 });
  const folderId = new URL(req.url).searchParams.get("folderId") || undefined;
  const [items, quota] = await Promise.all([listFolder(folderId), getDriveQuota()]);
  return NextResponse.json({ items, quota });
}

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return new NextResponse("Forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!fileId || !name) return NextResponse.json({ error: "Missing fileId or name" }, { status: 400 });

  const { drive: d } = drive();
  const res = await d.files.update({
    fileId,
    requestBody: { name },
    fields: "id,name",
  });
  return NextResponse.json({ file: res.data });
}

export async function DELETE(req: Request) {
  if (!(await requireAdmin())) return new NextResponse("Forbidden", { status: 403 });
  const fileId = new URL(req.url).searchParams.get("id") || "";
  if (!fileId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const { drive: d } = drive();
  await d.files.update({
    fileId,
    requestBody: { trashed: true },
  });
  return NextResponse.json({ ok: true });
}
