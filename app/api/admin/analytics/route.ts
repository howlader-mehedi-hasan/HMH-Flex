import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/access";
import { listUsers } from "@/lib/users";
import { listLoginLogs, listWatchLogs } from "@/lib/logs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new NextResponse("Forbidden", { status: 403 });

  const [users, loginLogs, watchLogs] = await Promise.all([
    listUsers(),
    listLoginLogs(100),
    listWatchLogs(150),
  ]);

  return NextResponse.json({ users, loginLogs, watchLogs });
}
