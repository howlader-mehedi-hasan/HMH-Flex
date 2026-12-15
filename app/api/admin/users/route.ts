import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { createUser, deleteUser, listUsers, updateUser } from "@/lib/users";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function GET() {
  if (!(await requireAdmin())) return new NextResponse("Forbidden", { status: 403 });
  return NextResponse.json({ users: await listUsers() });
}

export async function POST(req: Request) {
  if (!(await requireAdmin())) return new NextResponse("Forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  try {
    const user = await createUser({
      username: String(body.username ?? ""),
      name: String(body.name ?? ""),
      password: String(body.password ?? ""),
      role: body.role === "admin" ? "admin" : "member",
      allowedFolderIds: Array.isArray(body.allowedFolderIds) ? body.allowedFolderIds : [],
    });
    return NextResponse.json({ user });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return new NextResponse("Forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? "");
  if (!username) return NextResponse.json({ error: "Missing username" }, { status: 400 });
  if (username === admin.username && body.disabled === true) {
    return NextResponse.json({ error: "Cannot disable your own admin account" }, { status: 400 });
  }
  try {
    const user = await updateUser(username, {
      name: typeof body.name === "string" ? body.name : undefined,
      password: typeof body.password === "string" ? body.password : undefined,
      role: body.role === "admin" || body.role === "member" ? body.role : undefined,
      allowedFolderIds: Array.isArray(body.allowedFolderIds) ? body.allowedFolderIds : undefined,
      disabled: typeof body.disabled === "boolean" ? body.disabled : undefined,
    });
    return NextResponse.json({ user });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return new NextResponse("Forbidden", { status: 403 });
  const username = new URL(req.url).searchParams.get("username") ?? "";
  if (!username || username === admin.username) {
    return NextResponse.json({ error: "Cannot delete this user" }, { status: 400 });
  }
  await deleteUser(username);
  return NextResponse.json({ ok: true });
}
