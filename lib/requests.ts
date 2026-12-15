import { db } from "./firebase";

export type MovieRequest = {
  id: string;
  username: string;
  userName: string;
  title: string;
  note: string;
  status: "pending" | "added" | "declined";
  createdAt: number;
};

const col = () => db.collection("movie_requests");

export async function createMovieRequest(input: {
  username: string;
  userName: string;
  title: string;
  note?: string;
}): Promise<MovieRequest> {
  const ref = col().doc();
  const req: MovieRequest = {
    id: ref.id,
    username: input.username,
    userName: input.userName || input.username,
    title: input.title.trim(),
    note: (input.note || "").trim(),
    status: "pending",
    createdAt: Date.now(),
  };
  await ref.set(req);
  return req;
}

export async function listMovieRequests(username?: string): Promise<MovieRequest[]> {
  const snap = username
    ? await col().where("username", "==", username).get()
    : await col().orderBy("createdAt", "desc").limit(100).get();
  return snap.docs
    .map((d) => d.data() as MovieRequest)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function updateRequestStatus(id: string, status: "pending" | "added" | "declined") {
  await col().doc(id).update({ status });
}
