import { NextResponse } from "next/server";
import { oauthClient } from "@/lib/drive";

// One-time setup: shows the refresh token so you can paste it into .env.local
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (!code) return new NextResponse("Missing code", { status: 400 });
  const { tokens } = await oauthClient().getToken(code);
  return new NextResponse(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token ?? "(none; revoke app access and retry)"}`);
}
