import { createHmac, timingSafeEqual } from "crypto";

function signSecret() {
  return process.env.STREAM_SIGNING_SECRET || process.env.SESSION_SECRET || "";
}

export function createStreamToken(fileId: string, ttlMs = 6 * 60 * 60 * 1000): string {
  const secret = signSecret();
  const exp = String(Date.now() + ttlMs);
  const sig = createHmac("sha256", secret).update(`${fileId}:${exp}`).digest("hex");
  return `${exp}.${sig}`;
}

export function verifyStreamToken(fileId: string, token?: string | null): boolean {
  const secret = signSecret();
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expStr, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expected = createHmac("sha256", secret).update(`${fileId}:${expStr}`).digest("hex");
  const a = Buffer.from(sigHex);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function buildStreamUrl(fileId: string): string {
  const workerUrl = process.env.STREAM_WORKER_URL?.replace(/\/+$/, "");
  if (workerUrl && process.env.STREAM_SIGNING_SECRET) {
    return `${workerUrl}/stream/${fileId}?token=${createStreamToken(fileId)}`;
  }
  return `/api/stream/${fileId}`;
}

export function buildExternalStreamUrl(fileId: string): string {
  const workerUrl = process.env.STREAM_WORKER_URL?.replace(/\/+$/, "");
  if (workerUrl && process.env.STREAM_SIGNING_SECRET) {
    return `${workerUrl}/stream/${fileId}?token=${createStreamToken(fileId)}`;
  }
  return `/api/stream/${fileId}?st=${createStreamToken(fileId)}`;
}
