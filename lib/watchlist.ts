import { db } from "./firebase";

export type WatchlistItem = {
  uid: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  addedAt: number;
};

const col = () => db.collection("watchlist");
const docId = (uid: string, fileId: string) => `${uid}_${fileId}`;

export async function listWatchlist(uid: string): Promise<WatchlistItem[]> {
  const snap = await col().where("uid", "==", uid).get();
  return snap.docs
    .map((d) => d.data() as WatchlistItem)
    .sort((a, b) => b.addedAt - a.addedAt);
}

export async function isInWatchlist(uid: string, fileId: string): Promise<boolean> {
  const snap = await col().doc(docId(uid, fileId)).get();
  return snap.exists;
}

export async function toggleWatchlist(input: {
  uid: string;
  fileId: string;
  fileName: string;
  mimeType?: string;
}): Promise<boolean> {
  const ref = col().doc(docId(input.uid, input.fileId));
  const snap = await ref.get();
  if (snap.exists) {
    await ref.delete();
    return false;
  }
  await ref.set({
    uid: input.uid,
    fileId: input.fileId,
    fileName: input.fileName || "Saved Video",
    mimeType: input.mimeType || "video/mp4",
    addedAt: Date.now(),
  });
  return true;
}
