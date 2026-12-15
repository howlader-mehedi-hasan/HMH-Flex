import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import UploadClient from "./UploadClient";
import { getCurrentUser } from "@/lib/access";
import { listFolder, isFolder } from "@/lib/drive";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const root = await listFolder();
  const folders = root
    .filter((f) => isFolder(f.mimeType) && f.id && f.name)
    .map((f) => ({ id: f.id!, name: f.name! }));

  return (
    <>
      <Nav user={user} />
      <main className="mx-auto max-w-4xl px-6 pb-16 pt-28 md:px-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black tracking-tight">Upload to Drive</h1>
            <p className="text-sm text-neutral-400">Upload movies or episodes directly to your Google Drive storage</p>
          </div>
          <Link href="/" className="rounded border border-white/20 px-4 py-2 text-sm hover:bg-white hover:text-black">
            ← Back to Home
          </Link>
        </div>
        <UploadClient
          initialFolders={folders}
          rootFolderId={process.env.DRIVE_ROOT_FOLDER_ID || "root"}
        />
      </main>
    </>
  );
}
