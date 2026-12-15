import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { getLastPlayback } from "@/lib/progress";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const last = await getLastPlayback(user.username);
  return NextResponse.json({ last });
}
