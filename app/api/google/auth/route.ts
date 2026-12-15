import { NextResponse } from "next/server";
import { oauthClient } from "@/lib/drive";

export function GET() {
  const url = oauthClient().generateAuthUrl({
    access_type: "offline", prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive"],
  });
  return NextResponse.redirect(url);
}
