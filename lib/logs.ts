import { db } from "./firebase";

export type LoginLog = {
  id: string;
  username: string;
  name: string;
  role: string;
  ip: string;
  userAgent: string;
  loginAt: number;
};

export type WatchLog = {
  sessionId: string;
  uid: string;
  fileId: string;
  fileName: string;
  watchedSeconds: number;
  lastPosition: number;
  duration: number;
  startedAt: number;
  updatedAt: number;
};

const loginCol = () => db.collection("login_logs");
const watchCol = () => db.collection("watch_logs");

export async function recordLogin(input: {
  username: string;
  name: string;
  role: string;
  ip: string;
  userAgent: string;
}) {
  const now = Date.now();
  const ref = loginCol().doc();
  const entry: LoginLog = {
    id: ref.id,
    username: input.username,
    name: input.name,
    role: input.role,
    ip: input.ip,
    userAgent: input.userAgent,
    loginAt: now,
  };
  await Promise.all([
    ref.set(entry),
    db.collection("users").doc(input.username).set({ lastLoginAt: now }, { merge: true }),
  ]);
}

export async function recordWatchSession(input: {
  sessionId: string;
  uid: string;
  fileId: string;
  fileName: string;
  watchedSeconds: number;
  lastPosition: number;
  duration: number;
}) {
  if (!input.sessionId) return;
  const ref = watchCol().doc(input.sessionId);
  const snap = await ref.get();
  const now = Date.now();
  const prevWatched = snap.exists ? Number((snap.data() as WatchLog).watchedSeconds || 0) : 0;
  const startedAt = snap.exists ? Number((snap.data() as WatchLog).startedAt || now) : now;

  await ref.set(
    {
      sessionId: input.sessionId,
      uid: input.uid,
      fileId: input.fileId,
      fileName: input.fileName || "Unknown Video",
      watchedSeconds: Math.max(prevWatched, Math.floor(input.watchedSeconds)),
      lastPosition: Math.floor(input.lastPosition),
      duration: Math.floor(input.duration),
      startedAt,
      updatedAt: now,
    },
    { merge: true },
  );
}

export async function listLoginLogs(limit = 100): Promise<LoginLog[]> {
  const snap = await loginCol().orderBy("loginAt", "desc").limit(limit).get();
  return snap.docs.map((d) => d.data() as LoginLog);
}

export async function listWatchLogs(limit = 150): Promise<WatchLog[]> {
  const snap = await watchCol().orderBy("updatedAt", "desc").limit(limit).get();
  return snap.docs.map((d) => d.data() as WatchLog);
}
