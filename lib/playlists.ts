import { db } from "./firebase";

export type PlaylistItem = {
  fileId: string;
  fileName: string;
  addedAt: number;
};

export type Playlist = {
  id: string;
  uid: string;
  name: string;
  items: PlaylistItem[];
  createdAt: number;
  updatedAt: number;
};

const col = () => db.collection("playlists");

export async function listPlaylists(uid: string): Promise<Playlist[]> {
  const snap = await col().where("uid", "==", uid).get();
  return snap.docs
    .map((d) => d.data() as Playlist)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getPlaylist(id: string): Promise<Playlist | null> {
  const snap = await col().doc(id).get();
  return snap.exists ? (snap.data() as Playlist) : null;
}

export async function createPlaylist(uid: string, name: string): Promise<Playlist> {
  const ref = col().doc();
  const now = Date.now();
  const pl: Playlist = {
    id: ref.id,
    uid,
    name: name.trim(),
    items: [],
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(pl);
  return pl;
}

export async function addToPlaylist(playlistId: string, uid: string, item: { fileId: string; fileName: string }) {
  const ref = col().doc(playlistId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Playlist not found");
  const pl = snap.data() as Playlist;
  if (pl.uid !== uid) throw new Error("Forbidden");
  if (pl.items.some((x) => x.fileId === item.fileId)) return pl;
  const items = [...pl.items, { fileId: item.fileId, fileName: item.fileName, addedAt: Date.now() }];
  await ref.update({ items, updatedAt: Date.now() });
  return { ...pl, items };
}

export async function removeFromPlaylist(playlistId: string, uid: string, fileId: string) {
  const ref = col().doc(playlistId);
  const snap = await ref.get();
  if (!snap.exists) return;
  const pl = snap.data() as Playlist;
  if (pl.uid !== uid) throw new Error("Forbidden");
  const items = pl.items.filter((x) => x.fileId !== fileId);
  await ref.update({ items, updatedAt: Date.now() });
}

export async function deletePlaylist(playlistId: string, uid: string) {
  const ref = col().doc(playlistId);
  const snap = await ref.get();
  if (!snap.exists) return;
  if ((snap.data() as Playlist).uid !== uid) throw new Error("Forbidden");
  await ref.delete();
}
