import { cookies } from "next/headers";
import { COOKIE, getSession } from "./session";
import { getUser, type PublicUser } from "./users";
import { drive } from "./drive";

const parentCache = new Map<string, { parents: string[]; exp: number }>();

export async function getCurrentUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  const session = await getSession(token);
  if (!session) return null;
  const user = await getUser(session.username);
  if (!user || user.disabled) return null;
  const { passwordHash: _, ...pub } = user;
  return pub;
}

async function getParents(fileId: string): Promise<string[]> {
  const cached = parentCache.get(fileId);
  if (cached && cached.exp > Date.now()) return cached.parents;
  const { drive: d } = drive();
  const res = await d.files.get({ fileId, fields: "parents" }).catch(() => null);
  const parents = res?.data.parents ?? [];
  parentCache.set(fileId, { parents, exp: Date.now() + 60_000 });
  return parents;
}

export async function canAccessItem(user: PublicUser, itemId: string): Promise<boolean> {
  if (user.role === "admin") return true;
  if (!user.allowedFolderIds.length) return false;
  const allowed = new Set(user.allowedFolderIds);
  const rootId = process.env.DRIVE_ROOT_FOLDER_ID || "root";

  let cur: string | undefined = itemId;
  for (let i = 0; i < 10 && cur; i++) {
    if (allowed.has(cur)) return true;
    if (cur === rootId || cur === "root") return false;
    const parents = await getParents(cur);
    cur = parents[0];
  }
  return false;
}
