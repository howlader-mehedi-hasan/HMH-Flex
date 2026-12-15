import Link from "next/link";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import PartyClient from "./PartyClient";
import { getCurrentUser } from "@/lib/access";
import { getParty } from "@/lib/party";
import { buildStreamUrl } from "@/lib/stream-token";

export const dynamic = "force-dynamic";

export default async function PartyPage({ params }: { params: Promise<{ roomId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { roomId } = await params;
  const room = await getParty(roomId.toUpperCase());
  if (!room) redirect("/");

  const streamUrl = buildStreamUrl(room.fileId);

  return (
    <>
      <Nav user={user} />
      <main className="mx-auto max-w-[1500px] px-4 pb-24 pt-20 md:px-10 md:pt-24">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h1 className="truncate text-xl font-black md:text-2xl">🍿 Watch Party — {room.fileName}</h1>
          <Link href={`/watch/${room.fileId}`} className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white hover:text-black">
            Solo Player
          </Link>
        </div>
        <PartyClient initialRoom={room} streamUrl={streamUrl} currentUsername={user.username} />
      </main>
    </>
  );
}
