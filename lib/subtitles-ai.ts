import { drive } from "./drive";
import { db } from "./firebase";

let cachedGroqModel: { id: string; exp: number } | null = null;
let cachedGeminiModel: { id: string; exp: number } | null = null;

async function listGroqModels(groqKey: string): Promise<string[]> {
  const preferred = [
    "llama-3.1-8b-instant",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "llama-3.3-70b-versatile",
    "openai/gpt-oss-20b",
    "qwen/qwen3-32b",
    "gemma2-9b-it",
  ];
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${groqKey}` },
    });
    if (res.ok) {
      const data = await res.json();
      const ids: string[] = (data.data ?? [])
        .map((m: { id: string }) => m.id)
        .filter((id: string) => !/whisper|guard|tts|embed|safeguard|orpheus/i.test(id));
      const ordered = [
        ...preferred.filter((p) => ids.includes(p)),
        ...ids.filter((id) => !preferred.includes(id)),
      ];
      if (ordered.length) return ordered;
    }
  } catch {}
  return preferred;
}

async function callGroq(groqKey: string, prompt: string): Promise<string> {
  const candidates =
    cachedGroqModel && cachedGroqModel.exp > Date.now()
      ? [cachedGroqModel.id, ...(await listGroqModels(groqKey)).filter((m) => m !== cachedGroqModel!.id)]
      : await listGroqModels(groqKey);

  let lastErr = "";
  for (const model of candidates.slice(0, 5)) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
      }),
    });
    if (res.ok) {
      cachedGroqModel = { id: model, exp: Date.now() + 3600_000 };
      const d = await res.json();
      return d.choices?.[0]?.message?.content ?? "";
    }
    lastErr = `Groq (${model}): ${await res.text()}`;
    if (res.status === 401 || res.status === 403) break;
  }
  cachedGroqModel = null;
  throw new Error(lastErr || "Groq API failed");
}

async function listGeminiModels(geminiKey: string): Promise<string[]> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`);
    if (res.ok) {
      const data = await res.json();
      const names: string[] = (data.models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((m: { name: string }) => m.name.replace(/^models\//, ""))
        .filter((n: string) => /gemini/i.test(n));
      if (names.length) return names;
    }
  } catch {}
  return ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
}

async function callGemini(geminiKey: string, prompt: string): Promise<string> {
  const candidates =
    cachedGeminiModel && cachedGeminiModel.exp > Date.now()
      ? [cachedGeminiModel.id]
      : await listGeminiModels(geminiKey);

  let lastErr = "";
  for (const model of candidates.slice(0, 4)) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      },
    );
    if (res.ok) {
      cachedGeminiModel = { id: model, exp: Date.now() + 3600_000 };
      const d = await res.json();
      return d.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }
    lastErr = `Gemini (${model}): ${await res.text()}`;
  }
  cachedGeminiModel = null;
  throw new Error(lastErr || "Gemini API failed");
}

export async function translateSrt(
  srtContent: string,
  targetLang: string,
  provider: "auto" | "groq" | "gemini" = "auto",
): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (provider === "groq" && !groqKey) throw new Error("Missing GROQ_API_KEY in .env.local");
  if (provider === "gemini" && !geminiKey) throw new Error("Missing GEMINI_API_KEY in .env.local");
  if (!groqKey && !geminiKey) throw new Error("Missing GROQ_API_KEY or GEMINI_API_KEY in .env.local");

  const blocks = srtContent.replace(/\r\n/g, "\n").trim().split(/\n\n+/);
  const translatedBlocks: string[] = [];
  const batchSize = 35;

  for (let i = 0; i < blocks.length; i += batchSize) {
    const chunk = blocks.slice(i, i + batchSize).join("\n\n");
    const prompt = `Translate the following SRT subtitle blocks into ${targetLang}.
STRICT RULES:
1. Keep every cue number and timestamp line (e.g. 00:01:12,300 --> 00:01:15,100) 100% unchanged.
2. Only translate the spoken dialogue text.
3. Return ONLY valid SRT blocks with no extra commentary or markdown fences.

${chunk}`;

    let out = "";
    if (provider === "groq" && groqKey) {
      out = await callGroq(groqKey, prompt);
    } else if (provider === "gemini" && geminiKey) {
      out = await callGemini(geminiKey, prompt);
    } else if (groqKey && geminiKey) {
      try {
        out = await callGroq(groqKey, prompt);
      } catch (e1) {
        try {
          out = await callGemini(geminiKey, prompt);
        } catch (e2) {
          throw new Error(`${(e1 as Error).message} || ${(e2 as Error).message}`);
        }
      }
    } else if (groqKey) {
      out = await callGroq(groqKey, prompt);
    } else if (geminiKey) {
      out = await callGemini(geminiKey, prompt);
    }

    const cleaned = out.replace(/^```[a-z]*\n?/i, "").replace(/```$/i, "").trim();
    translatedBlocks.push(cleaned || chunk);
  }

  return translatedBlocks.join("\n\n") + "\n";
}

export async function saveSubtitleToDrive(input: {
  videoId: string;
  parentId: string;
  fileName: string;
  content: string;
}) {
  try {
    const { drive: d } = drive();
    const res = await d.files.create({
      requestBody: {
        name: input.fileName,
        mimeType: "application/x-subrip",
        parents: [input.parentId],
      },
      media: {
        mimeType: "text/plain",
        body: input.content,
      },
      fields: "id,name",
    });
    return res.data;
  } catch {
    // Fallback to Firestore if Google Drive storage quota is full
    const ref = db.collection("subtitles").doc();
    const id = `fs_${ref.id}`;
    await ref.set({
      id,
      videoId: input.videoId,
      name: input.fileName,
      content: input.content,
      createdAt: Date.now(),
    });
    return { id, name: input.fileName };
  }
}

export async function listFirestoreSubtitles(videoId: string): Promise<{ id: string; name: string }[]> {
  const snap = await db.collection("subtitles").where("videoId", "==", videoId).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return { id: String(data.id), name: String(data.name) };
  });
}
