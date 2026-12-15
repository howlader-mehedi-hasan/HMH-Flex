import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import HistoryClient from "./HistoryClient";
import { getCurrentUser } from "@/lib/access";
import { listRecentProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const items = await listRecentProgress(user.username, 50);

  return (
    <>
      <Nav user={user} />
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-24 md:px-10 md:pt-28">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black md:text-3xl">Watch History</h1>
            <p className="text-xs text-neutral-400">Manage your Continue Watching list and saved positions</p>
          </div>
          <Link href="/" className="rounded-lg border border-white/20 px-4 py-2 text-xs hover:bg-white hover:text-black">
            ← Home
          </Link>
        </div>
        <HistoryClient initial={items} />
      </main>
    </>
  );
}
