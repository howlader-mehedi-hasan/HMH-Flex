import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { createMovieRequest, listMovieRequests, updateRequestStatus } from "@/lib/requests";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const items = user.role === "admin"
    ? await listMovieRequests()
    : await listMovieRequests(user.username);
  return NextResponse.json({ requests: items });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) return NextResponse.json({ error: "Movie/show title is required" }, { status: 400 });

  const item = await createMovieRequest({
    username: user.username,
    userName: user.name,
    title,
    note: typeof body.note === "string" ? body.note : "",
  });
  return NextResponse.json({ request: item });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status;
  if (!id || !["pending", "added", "declined"].includes(status)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  await updateRequestStatus(id, status);
  return NextResponse.json({ ok: true });
}
