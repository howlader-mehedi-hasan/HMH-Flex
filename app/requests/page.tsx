import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import RequestsClient from "./RequestsClient";
import { getCurrentUser } from "@/lib/access";
import { listMovieRequests } from "@/lib/requests";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const initial = user.role === "admin"
    ? await listMovieRequests()
    : await listMovieRequests(user.username);

  return (
    <>
      <Nav user={user} />
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-24 md:px-10 md:pt-28">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black md:text-3xl">Movie Requests</h1>
            <p className="text-xs text-neutral-400">Ask the admin to upload new movies or series to Google Drive</p>
          </div>
          <Link href="/" className="rounded-lg border border-white/20 px-4 py-2 text-xs hover:bg-white hover:text-black">
            ← Home
          </Link>
        </div>
        <RequestsClient initial={initial} isAdmin={user.role === "admin"} />
      </main>
    </>
  );
}
