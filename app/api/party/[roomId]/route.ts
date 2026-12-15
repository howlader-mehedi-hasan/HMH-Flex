import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { addPartyChat, getParty, updatePartyPlayback } from "@/lib/party";

export async function GET(_: Request, ctx: { params: Promise<{ roomId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { roomId } = await ctx.params;
  const room = await getParty(roomId);
  if (!room) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json({ room });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ roomId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { roomId } = await ctx.params;
  const room = await getParty(roomId);
  if (!room) return new NextResponse("Not found", { status: 404 });

  const body = await req.json().catch(() => ({}));
  if (typeof body.message === "string" && body.message.trim()) {
    await addPartyChat(roomId, user.name || user.username, body.message.trim().slice(0, 300));
  }
  if (
    user.username === room.hostUsername &&
    typeof body.isPlaying === "boolean" &&
    typeof body.position === "number"
  ) {
    await updatePartyPlayback(roomId, { isPlaying: body.isPlaying, position: body.position });
  }
  return NextResponse.json({ room: await getParty(roomId) });
}
