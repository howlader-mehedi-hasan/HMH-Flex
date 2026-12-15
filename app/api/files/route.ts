import { NextResponse } from "next/server";
import { listFolder, isFolder } from "@/lib/drive";
import { canAccessItem, getCurrentUser } from "@/lib/access";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const folder = new URL(req.url).searchParams.get("folder");
  if (folder) {
    if (!(await canAccessItem(user, folder))) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    return NextResponse.json(await listFolder(folder));
  }

  const root = await listFolder();
  if (user.role === "admin") return NextResponse.json(root);
  const allowed = new Set(user.allowedFolderIds);
  return NextResponse.json(root.filter((f) => isFolder(f.mimeType) && f.id && allowed.has(f.id)));
}
