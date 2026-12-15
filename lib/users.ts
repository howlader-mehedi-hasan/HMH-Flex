import bcrypt from "bcryptjs";
import { timingSafeEqual } from "crypto";
import { db } from "./firebase";
import type { Role } from "./session";

export type UserRecord = {
  username: string;
  name: string;
  passwordHash: string;
  role: Role;
  allowedFolderIds: string[];
  disabled: boolean;
  createdAt: number;
  updatedAt: number;
  lastLoginAt?: number;
};

export type PublicUser = Omit<UserRecord, "passwordHash">;

const col = () => db.collection("users");
export const normalizeUsername = (u: string) => u.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");

export async function getUser(username: string): Promise<UserRecord | null> {
  const id = normalizeUsername(username);
  if (!id) return null;
  const snap = await col().doc(id).get();
  return snap.exists ? (snap.data() as UserRecord) : null;
}

export async function listUsers(): Promise<PublicUser[]> {
  const snap = await col().orderBy("createdAt", "asc").get();
  return snap.docs.map((d) => {
    const { passwordHash: _, ...rest } = d.data() as UserRecord;
    return rest;
  });
}

export async function createUser(input: {
  username: string;
  name: string;
  password: string;
  role: Role;
  allowedFolderIds: string[];
}): Promise<PublicUser> {
  const username = normalizeUsername(input.username);
  if (!username) throw new Error("Invalid username (use letters, numbers, _ or -)");
  if (!input.password || input.password.length < 4) throw new Error("Password must be at least 4 characters");
  const ref = col().doc(username);
  if ((await ref.get()).exists) throw new Error("Username already exists");

  const now = Date.now();
  const record: UserRecord = {
    username,
    name: input.name.trim() || username,
    passwordHash: await bcrypt.hash(input.password, 10),
    role: input.role === "admin" ? "admin" : "member",
    allowedFolderIds: Array.isArray(input.allowedFolderIds) ? input.allowedFolderIds : [],
    disabled: false,
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(record);
  const { passwordHash: _, ...pub } = record;
  return pub;
}

export async function updateUser(
  username: string,
  patch: { name?: string; password?: string; role?: Role; allowedFolderIds?: string[]; disabled?: boolean },
): Promise<PublicUser> {
  const id = normalizeUsername(username);
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("User not found");

  const updates: Partial<UserRecord> = { updatedAt: Date.now() };
  if (typeof patch.name === "string" && patch.name.trim()) updates.name = patch.name.trim();
  if (patch.role === "admin" || patch.role === "member") updates.role = patch.role;
  if (Array.isArray(patch.allowedFolderIds)) updates.allowedFolderIds = patch.allowedFolderIds;
  if (typeof patch.disabled === "boolean") updates.disabled = patch.disabled;
  if (typeof patch.password === "string" && patch.password.length > 0) {
    if (patch.password.length < 4) throw new Error("Password must be at least 4 characters");
    updates.passwordHash = await bcrypt.hash(patch.password, 10);
  }
  await ref.update(updates);
  const updated = (await ref.get()).data() as UserRecord;
  const { passwordHash: _, ...pub } = updated;
  return pub;
}

export async function deleteUser(username: string) {
  const id = normalizeUsername(username);
  await col().doc(id).delete();
}

export async function authenticate(username: string, password: string): Promise<PublicUser | null> {
  const id = normalizeUsername(username);
  if (!id || !password) return null;

  const envAdmin = normalizeUsername(process.env.APP_USER || process.env.ADMIN_USERNAME || "admin");
  const envPass = process.env.APP_PASSWORD ?? "";
  const a = Buffer.from(password);
  const b = Buffer.from(envPass);
  const matchesEnvAdmin =
    Boolean(envAdmin) &&
    id === envAdmin &&
    b.length > 0 &&
    a.length === b.length &&
    timingSafeEqual(a, b);

  const existing = await getUser(id);
  if (existing) {
    if (existing.disabled) return null;
    if (matchesEnvAdmin && existing.role === "admin") {
      const { passwordHash: _, ...pub } = existing;
      return pub;
    }
    const ok = await bcrypt.compare(password, existing.passwordHash);
    if (!ok) return null;
    const { passwordHash: _, ...pub } = existing;
    return pub;
  }

  // Auto-create super-admin from APP_USER + APP_PASSWORD
  if (matchesEnvAdmin) {
    return createUser({
      username: envAdmin,
      name: "Admin",
      password,
      role: "admin",
      allowedFolderIds: [],
    });
  }
  return null;
}
