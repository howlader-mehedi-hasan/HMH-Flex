import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "hmh_session";
export type Role = "admin" | "member";
export type SessionUser = { uid: string; username: string; name: string; role: Role };

const key = () => new TextEncoder().encode(process.env.SESSION_SECRET!);

export const signSession = (user: SessionUser) =>
  new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(key());

export async function getSession(token?: string): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (typeof payload.uid !== "string" || typeof payload.username !== "string") return null;
    return {
      uid: payload.uid,
      username: payload.username,
      name: typeof payload.name === "string" ? payload.name : payload.username,
      role: payload.role === "admin" ? "admin" : "member",
    };
  } catch {
    return null;
  }
}
