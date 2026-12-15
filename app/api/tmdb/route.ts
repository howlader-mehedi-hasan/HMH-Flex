import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { lookupTmdb } from "@/lib/tmdb";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const name = new URL(req.url).searchParams.get("name") ?? "";
  if (!name) return NextResponse.json({ meta: null });

  const meta = await lookupTmdb(name, true);
  return NextResponse.json({ meta });
}
