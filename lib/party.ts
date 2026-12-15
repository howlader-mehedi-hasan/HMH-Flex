import { db } from "./firebase";

export type PartyMessage = {
  id: string;
  sender: string;
  text: string;
  at: number;
};

export type PartyRoom = {
  roomId: string;
  fileId: string;
  fileName: string;
  hostUsername: string;
  isPlaying: boolean;
  position: number;
  updatedAt: number;
  messages: PartyMessage[];
};

const col = () => db.collection("parties");

export async function createParty(input: {
  fileId: string;
  fileName: string;
  hostUsername: string;
}): Promise<PartyRoom> {
  const roomId = Math.random().toString(36).slice(2, 8).toUpperCase();
  const room: PartyRoom = {
    roomId,
    fileId: input.fileId,
    fileName: input.fileName || "Movie Night",
    hostUsername: input.hostUsername,
    isPlaying: false,
    position: 0,
    updatedAt: Date.now(),
    messages: [
      {
        id: `sys_${Date.now()}`,
        sender: "System",
        text: `${input.hostUsername} started a Watch Party!`,
        at: Date.now(),
      },
    ],
  };
  await col().doc(roomId).set(room);
  return room;
}

export async function getParty(roomId: string): Promise<PartyRoom | null> {
  const snap = await col().doc(roomId).get();
  return snap.exists ? (snap.data() as PartyRoom) : null;
}

export async function updatePartyPlayback(
  roomId: string,
  patch: { isPlaying: boolean; position: number },
) {
  await col().doc(roomId).update({
    isPlaying: patch.isPlaying,
    position: patch.position,
    updatedAt: Date.now(),
  });
}

export async function addPartyChat(roomId: string, sender: string, text: string) {
  const ref = col().doc(roomId);
  const snap = await ref.get();
  if (!snap.exists) return;
  const room = snap.data() as PartyRoom;
  const next = [
    ...(room.messages || []),
    { id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, sender, text, at: Date.now() },
  ].slice(-40);
  await ref.update({ messages: next });
}
