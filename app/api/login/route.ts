import { NextResponse } from "next/server";
import { COOKIE, signSession } from "@/lib/session";
import { authenticate } from "@/lib/users";
import { recordLogin } from "@/lib/logs";

export async function POST(req: Request) {
  const { username = "admin", password = "" } = await req.json().catch(() => ({}));
  const user = await authenticate(String(username), String(password));
  if (!user) return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  const userAgent = req.headers.get("user-agent") || "Unknown";

  await recordLogin({
    username: user.username,
    name: user.name,
    role: user.role,
    ip,
    userAgent,
  }).catch(() => {});

  const token = await signSession({
    uid: user.username,
    username: user.username,
    name: user.name,
    role: user.role,
  });
  const res = NextResponse.json({ ok: true, role: user.role });
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
