import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { drive } from "@/lib/drive";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new NextResponse("Forbidden", { status: 403 });

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const mimeType = typeof body.mimeType === "string" && body.mimeType ? body.mimeType : "video/mp4";
  const size = Number(body.size) || 0;
  const folderId = typeof body.folderId === "string" && body.folderId
    ? body.folderId
    : process.env.DRIVE_ROOT_FOLDER_ID || "root";

  if (!name) return NextResponse.json({ error: "Missing file name" }, { status: 400 });

  const { auth } = drive();
  const { token } = await auth.getAccessToken();
  const origin = req.headers.get("origin") || new URL(req.url).origin;

  const initRes = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType,
      ...(size > 0 ? { "X-Upload-Content-Length": String(size) } : {}),
      Origin: origin,
    },
    body: JSON.stringify({
      name,
      parents: [folderId],
    }),
  });

  if (!initRes.ok) {
    const text = await initRes.text();
    return NextResponse.json({ error: `Drive init failed: ${text}` }, { status: 500 });
  }

  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) {
    return NextResponse.json({ error: "Missing upload location from Drive" }, { status: 500 });
  }

  return NextResponse.json({ uploadUrl });
}
