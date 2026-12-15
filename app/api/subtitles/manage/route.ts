import { NextResponse } from "next/server";
import { canAccessItem, getCurrentUser } from "@/lib/access";
import { drive } from "@/lib/drive";
import { saveSubtitleToDrive, translateSrt } from "@/lib/subtitles-ai";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const key = process.env.OPENSUBTITLES_API_KEY?.trim();
  if (!key) {
    return NextResponse.json({
      needsKey: true,
      results: [],
      message: "Set OPENSUBTITLES_API_KEY in .env.local to search online subtitles, or paste/translate an existing .srt below.",
    });
  }

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("query") ?? "").trim();
  const lang = (searchParams.get("lang") ?? "").trim();
  if (!query) return NextResponse.json({ results: [] });

  const url = new URL("https://api.opensubtitles.com/api/v1/subtitles");
  url.searchParams.set("query", query);
  if (lang && lang !== "all") url.searchParams.set("languages", lang);

  const res = await fetch(url.toString(), {
    headers: {
      "Api-Key": key,
      "User-Agent": "HMHFlex v1.0",
    },
  });

  if (!res.ok) {
    return NextResponse.json({ error: `OpenSubtitles error: ${res.status}`, results: [] }, { status: 502 });
  }

  const data = await res.json();
  const results = (data.data ?? []).slice(0, 10).map((item: {
    attributes?: {
      language?: string;
      release?: string;
      download_count?: number;
      files?: { file_id: number; file_name: string }[];
    };
  }) => ({
    fileId: item.attributes?.files?.[0]?.file_id,
    fileName: item.attributes?.files?.[0]?.file_name || item.attributes?.release || "Subtitle",
    language: item.attributes?.language || lang,
    downloads: item.attributes?.download_count || 0,
  })).filter((r: { fileId?: number }) => Boolean(r.fileId));

  return NextResponse.json({ results });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const body = await req.json().catch(() => ({}));
  const videoId = typeof body.videoId === "string" ? body.videoId : "";
  if (!videoId || !(await canAccessItem(user, videoId))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { drive: d, auth } = drive();
  const videoMeta = await d.files.get({ fileId: videoId, fields: "name,parents" });
  const parentId = videoMeta.data.parents?.[0] || process.env.DRIVE_ROOT_FOLDER_ID || "root";
  const baseName = (videoMeta.data.name || "video").replace(/\.[a-z0-9]{2,4}$/i, "");

  let srtText = typeof body.srtText === "string" ? body.srtText : "";

  if (!srtText && typeof body.driveSubtitleId === "string" && body.driveSubtitleId) {
    if (!(await canAccessItem(user, body.driveSubtitleId))) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    const { token } = await auth.getAccessToken();
    const dl = await fetch(`https://www.googleapis.com/drive/v3/files/${body.driveSubtitleId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!dl.ok) return NextResponse.json({ error: "Failed to read Drive subtitle" }, { status: 500 });
    srtText = await dl.text();
  }

  if (!srtText && typeof body.openSubFileId === "number") {
    const key = process.env.OPENSUBTITLES_API_KEY?.trim();
    if (!key) return NextResponse.json({ error: "Missing OPENSUBTITLES_API_KEY" }, { status: 400 });
    const dlReq = await fetch("https://api.opensubtitles.com/api/v1/download", {
      method: "POST",
      headers: {
        "Api-Key": key,
        "Content-Type": "application/json",
        "User-Agent": "HMHFlex v1.0",
      },
      body: JSON.stringify({ file_id: body.openSubFileId }),
    });
    const dlData = await dlReq.json().catch(() => ({}));
    if (!dlReq.ok || !dlData.link) {
      return NextResponse.json({ error: "Failed to get OpenSubtitles download link" }, { status: 502 });
    }
    const fileRes = await fetch(dlData.link);
    srtText = await fileRes.text();
  }

  if (!srtText.trim()) {
    return NextResponse.json({ error: "No subtitle content provided" }, { status: 400 });
  }

  const targetLang = typeof body.targetLang === "string" ? body.targetLang.trim() : "";
  const langCode = typeof body.langCode === "string" && body.langCode.trim() ? body.langCode.trim() : "sub";
  const provider = body.provider === "groq" || body.provider === "gemini" ? body.provider : "auto";

  try {
    const finalContent = targetLang ? await translateSrt(srtText, targetLang, provider) : srtText;
    const saved = await saveSubtitleToDrive({
      videoId,
      parentId,
      fileName: `${baseName}.${langCode}.srt`,
      content: finalContent,
    });
    return NextResponse.json({ subtitle: saved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
