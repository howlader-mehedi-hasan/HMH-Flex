import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync, existsSync } from "fs";
import path from "path";

function loadCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    const parsed = JSON.parse(raw);
    if (typeof parsed.private_key === "string") parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    return cert(parsed);
  }
  const localPath = path.join(process.cwd(), "serviceAccountKey.json");
  if (existsSync(localPath)) return cert(JSON.parse(readFileSync(localPath, "utf8")));
  throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON or serviceAccountKey.json");
}

const app = getApps()[0] ?? initializeApp({ credential: loadCredential() });
export const db = getFirestore(app);
