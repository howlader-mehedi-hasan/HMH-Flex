import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import AdminClient from "./AdminClient";
import { getCurrentUser } from "@/lib/access";
import { listUsers } from "@/lib/users";
import { listLoginLogs, listWatchLogs } from "@/lib/logs";
import { getDriveQuota, listFolder, isFolder } from "@/lib/drive";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const [users, loginLogs, watchLogs, root, quota] = await Promise.all([
    listUsers(),
    listLoginLogs(100),
    listWatchLogs(150),
    listFolder(),
    getDriveQuota().catch(() => ({ limit: 0, usage: 0, usageInDrive: 0, usageInDriveTrash: 0 })),
  ]);

  const folders = root
    .filter((f) => isFolder(f.mimeType) && f.id && f.name)
    .map((f) => ({ id: f.id!, name: f.name! }));

  return (
    <>
      <Nav user={user} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-24 md:px-12 md:pt-28">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">Command Center</h1>
            <p className="text-sm text-neutral-400">User control, view permissions, Drive storage, login history, and playback analytics</p>
          </div>
          <div className="flex gap-3">
            <Link href="/upload" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              Upload Media
            </Link>
            <Link href="/" className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white hover:text-black">
              ← Back to Home
            </Link>
          </div>
        </div>
        <AdminClient
          initialUsers={users}
          initialLoginLogs={loginLogs}
          initialWatchLogs={watchLogs}
          folders={folders}
          initialQuota={quota}
          rootFolderId={process.env.DRIVE_ROOT_FOLDER_ID || "root"}
          currentUsername={user.username}
        />
      </main>
    </>
  );
}
