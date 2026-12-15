import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { drive } from "@/lib/drive";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new NextResponse("Forbidden", { status: 403 });

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const parentId = typeof body.parentId === "string" && body.parentId
    ? body.parentId
    : process.env.DRIVE_ROOT_FOLDER_ID || "root";

  if (!name) return NextResponse.json({ error: "Folder name is required" }, { status: 400 });

  const { drive: d } = drive();
  const res = await d.files.create({
    requestBody: {
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    },
    fields: "id,name",
  });

  return NextResponse.json({ folder: res.data });
}
