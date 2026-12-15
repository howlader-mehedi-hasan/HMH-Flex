import { NextRequest, NextResponse } from "next/server";
import { COOKIE, getSession } from "@/lib/session";

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (pathname.startsWith("/login") || pathname === "/api/login" || pathname === "/manifest.webmanifest" || pathname === "/sw.js" || pathname === "/icon.svg" || pathname === "/logo.jpg") return NextResponse.next();

  // Allow signed external player stream requests (verified inside route handler)
  if (pathname.startsWith("/api/stream/") && searchParams.has("st")) {
    return NextResponse.next();
  }

  const session = await getSession(req.cookies.get(COOKIE)?.value);
  if (!session) {
    if (pathname.startsWith("/api/")) return new NextResponse("Unauthorized", { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const adminOnly =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/upload") ||
    pathname.startsWith("/api/upload") ||
    pathname.startsWith("/api/folders") ||
    pathname.startsWith("/api/google");

  if (adminOnly && session.role !== "admin") {
    if (pathname.startsWith("/api/")) return new NextResponse("Forbidden", { status: 403 });
    return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
