import { db } from "./firebase";

export type ProgressRecord = {
  uid: string;
  fileId: string;
  fileName: string;
  position: number;
  duration: number;
  updatedAt: number;
};

const col = () => db.collection("progress");
const docId = (uid: string, fileId: string) => `${uid}_${fileId}`;

export async function getProgress(uid: string, fileId: string): Promise<ProgressRecord | null> {
  const snap = await col().doc(docId(uid, fileId)).get();
  return snap.exists ? (snap.data() as ProgressRecord) : null;
}

export async function listRecentProgress(uid: string, limit = 12): Promise<ProgressRecord[]> {
  const snap = await col().where("uid", "==", uid).get();
  return snap.docs
    .map((d) => d.data() as ProgressRecord)
    .filter((p) => p.position > 5 && (!p.duration || p.position / p.duration < 0.96))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

export async function getLastPlayback(uid: string): Promise<{
  fileId: string;
  fileName: string;
  position: number;
  updatedAt: number;
} | null> {
  const userSnap = await db.collection("users").doc(uid).get();
  const lp = userSnap.exists ? userSnap.data()?.lastPlayback : null;
  if (lp?.fileId) return lp;

  const recent = await listRecentProgress(uid, 1);
  if (recent[0]) {
    return {
      fileId: recent[0].fileId,
      fileName: recent[0].fileName,
      position: recent[0].position,
      updatedAt: recent[0].updatedAt,
    };
  }
  return null;
}

export async function saveProgress(input: {
  uid: string;
  fileId: string;
  fileName?: string;
  position: number;
  duration?: number;
  ended?: boolean;
}) {
  const ref = col().doc(docId(input.uid, input.fileId));
  const pos = Math.floor(input.position);
  const dur = Math.floor(input.duration ?? 0);
  const now = Date.now();

  await db
    .collection("users")
    .doc(input.uid)
    .set(
      {
        lastPlayback: {
          fileId: input.fileId,
          fileName: input.fileName ?? "",
          position: input.ended ? 0 : pos,
          updatedAt: now,
        },
      },
      { merge: true },
    )
    .catch(() => {});

  if (input.ended || (dur > 0 && pos / dur >= 0.96)) {
    await ref.delete().catch(() => {});
    return;
  }
  if (pos <= 5) return;

  await ref.set(
    {
      uid: input.uid,
      fileId: input.fileId,
      fileName: input.fileName ?? "",
      position: pos,
      duration: dur,
      updatedAt: now,
    },
    { merge: true },
  );
}
