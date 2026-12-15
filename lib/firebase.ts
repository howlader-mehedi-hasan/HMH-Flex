import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { readFileSync, existsSync } from "fs";
import path from "path";

function loadCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    const parsed = JSON.parse(raw);
    if (typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return cert(parsed);
  }
  const localPath = path.join(process.cwd(), "serviceAccountKey.json");
  if (existsSync(localPath)) return cert(JSON.parse(readFileSync(localPath, "utf8")));
  throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON or serviceAccountKey.json");
}

let cachedDb: Firestore | null = null;

export function getDb(): Firestore {
  if (cachedDb) return cachedDb;
  const app = getApps()[0] ?? initializeApp({ credential: loadCredential() });
  cachedDb = getFirestore(app);
  return cachedDb;
}

// Lazy proxy so Next.js build-time route collection never throws when credentials are only set at runtime
export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    const instance = getDb();
    const val = Reflect.get(instance, prop, instance);
    return typeof val === "function" ? val.bind(instance) : val;
  },
});
