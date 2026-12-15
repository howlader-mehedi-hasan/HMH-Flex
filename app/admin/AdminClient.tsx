"use client";
import { useMemo, useState } from "react";
import type { PublicUser } from "@/lib/users";
import type { LoginLog, WatchLog } from "@/lib/logs";

type Folder = { id: string; name: string };
type Tab = "overview" | "users" | "watch" | "logins" | "drive";
type Quota = { limit: number; usage: number; usageInDrive: number; usageInDriveTrash: number };
type DriveItem = { id?: string | null; name?: string | null; mimeType?: string | null; size?: string | null };

const fmtDur = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
};

const fmtTime = (ms?: number) => {
  if (!ms) return "Never";
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const shortDevice = (ua: string) => {
  if (!ua || ua === "Unknown") return "Unknown";
  if (ua.includes("iPhone")) return "iPhone";
  if (ua.includes("Android")) return "Android";
  if (ua.includes("Mac OS")) return ua.includes("Chrome") ? "Mac • Chrome" : ua.includes("Safari") ? "Mac • Safari" : "Mac";
  if (ua.includes("Windows")) return ua.includes("Chrome") ? "Win • Chrome" : "Windows";
  return ua.slice(0, 28);
};

export default function AdminClient({
  initialUsers,
  initialLoginLogs,
  initialWatchLogs,
  folders,
  initialQuota,
  rootFolderId,
  currentUsername,
}: {
  initialUsers: PublicUser[];
  initialLoginLogs: LoginLog[];
  initialWatchLogs: WatchLog[];
  folders: Folder[];
  initialQuota: Quota;
  rootFolderId: string;
  currentUsername: string;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [users, setUsers] = useState<PublicUser[]>(initialUsers);
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>(initialLoginLogs);
  const [watchLogs, setWatchLogs] = useState<WatchLog[]>(initialWatchLogs);
  const [refreshing, setRefreshing] = useState(false);
  const [quota, setQuota] = useState<Quota>(initialQuota);
  const [driveFolder, setDriveFolder] = useState(rootFolderId);
  const [driveItems, setDriveItems] = useState<DriveItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Filters
  const [userQuery, setUserQuery] = useState("");
  const [watchQuery, setWatchQuery] = useState("");
  const [loginQuery, setLoginQuery] = useState("");

  // New user form
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);

  // Editing user
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRole, setEditRole] = useState<"member" | "admin">("member");
  const [editFolders, setEditFolders] = useState<string[]>([]);


  const fmtBytes = (b: number) => {
    if (!b) return "0 GB";
    const tb = b / (1024 ** 4);
    if (tb >= 1) return `${tb.toFixed(2)} TB`;
    const gb = b / (1024 ** 3);
    if (gb >= 1) return `${gb.toFixed(2)} GB`;
    return `${(b / (1024 ** 2)).toFixed(1)} MB`;
  };

  async function loadDriveFolder(folderId: string) {
    setDriveLoading(true);
    setDriveFolder(folderId);
    const r = await fetch(`/api/admin/drive?folderId=${encodeURIComponent(folderId)}`);
    if (r.ok) {
      const d = await r.json();
      setDriveItems(d.items ?? []);
      if (d.quota) setQuota(d.quota);
    }
    setDriveLoading(false);
  }

  async function renameDriveItem(fileId: string) {
    if (!renameVal.trim()) return;
    setErr("");
    setMsg("");
    const r = await fetch("/api/admin/drive", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId, name: renameVal.trim() }),
    });
    if (r.ok) {
      setRenamingId(null);
      setMsg("Renamed item in Google Drive");
      await loadDriveFolder(driveFolder);
    } else {
      setErr("Failed to rename item");
    }
  }

  async function trashDriveItem(fileId: string, name: string) {
    if (!confirm(`Move "${name}" to Google Drive Trash?`)) return;
    setErr("");
    setMsg("");
    const r = await fetch(`/api/admin/drive?id=${encodeURIComponent(fileId)}`, { method: "DELETE" });
    if (r.ok) {
      setMsg(`Moved "${name}" to Trash`);
      await loadDriveFolder(driveFolder);
    } else {
      setErr("Failed to trash item");
    }
  }

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  async function refreshAll() {
    setRefreshing(true);
    const r = await fetch("/api/admin/analytics");
    if (r.ok) {
      const d = await r.json();
      setUsers(d.users ?? []);
      setLoginLogs(d.loginLogs ?? []);
      setWatchLogs(d.watchLogs ?? []);
    }
    setRefreshing(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const r = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, name, password, role, allowedFolderIds: selectedFolders }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(d.error || "Failed to create user");
      return;
    }
    setUsername("");
    setName("");
    setPassword("");
    setRole("member");
    setSelectedFolders([]);
    setMsg(`Created user "${d.user.username}"`);
    await refreshAll();
  }

  function startEdit(u: PublicUser) {
    setEditing(u.username);
    setEditName(u.name);
    setEditPassword("");
    setEditRole(u.role);
    setEditFolders(u.allowedFolderIds);
    setErr("");
    setMsg("");
  }

  async function saveEdit(targetUsername: string) {
    setErr("");
    setMsg("");
    const r = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: targetUsername,
        name: editName,
        role: editRole,
        allowedFolderIds: editFolders,
        ...(editPassword ? { password: editPassword } : {}),
      }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(d.error || "Failed to update user");
      return;
    }
    setEditing(null);
    setMsg(`Updated "${targetUsername}"`);
    await refreshAll();
  }

  async function toggleDisabled(u: PublicUser) {
    setErr("");
    setMsg("");
    const r = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: u.username, disabled: !u.disabled }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(d.error || "Failed to update status");
      return;
    }
    await refreshAll();
  }

  async function handleDelete(targetUsername: string) {
    if (!confirm(`Delete user "${targetUsername}"?`)) return;
    setErr("");
    setMsg("");
    const r = await fetch(`/api/admin/users?username=${encodeURIComponent(targetUsername)}`, {
      method: "DELETE",
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      setErr(d.error || "Failed to delete user");
      return;
    }
    setMsg(`Deleted "${targetUsername}"`);
    await refreshAll();
  }

  const folderNameMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);

  const watchByUser = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of watchLogs) {
      map.set(w.uid, (map.get(w.uid) ?? 0) + (w.watchedSeconds || 0));
    }
    return map;
  }, [watchLogs]);

  const totalWatchSec = useMemo(
    () => watchLogs.reduce((acc, w) => acc + (w.watchedSeconds || 0), 0),
    [watchLogs],
  );
  const maxUserWatch = useMemo(
    () => Math.max(1, ...users.map((u) => watchByUser.get(u.username) ?? 0)),
    [users, watchByUser],
  );
  const activeCount = users.filter((u) => !u.disabled).length;

  const filteredUsers = users.filter((u) =>
    `${u.username} ${u.name}`.toLowerCase().includes(userQuery.toLowerCase()),
  );
  const filteredWatch = watchLogs.filter((w) =>
    `${w.uid} ${w.fileName}`.toLowerCase().includes(watchQuery.toLowerCase()),
  );
  const filteredLogins = loginLogs.filter((l) =>
    `${l.username} ${l.name} ${l.ip}`.toLowerCase().includes(loginQuery.toLowerCase()),
  );

  return (
    <div className="space-y-8">
      {/* Top KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-gradient-to-br from-neutral-900 to-neutral-950 p-5 ring-1 ring-white/10 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Active Users</p>
          <p className="mt-2 text-3xl font-black text-white">
            {activeCount} <span className="text-base font-normal text-neutral-500">/ {users.length}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-400">Family & Admin accounts</p>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-red-950/40 via-neutral-900 to-neutral-950 p-5 ring-1 ring-red-500/20 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Total Watch Time</p>
          <p className="mt-2 text-3xl font-black text-white">{fmtDur(totalWatchSec)}</p>
          <p className="mt-1 text-xs text-red-400">Across {watchLogs.length} sessions</p>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-neutral-900 to-neutral-950 p-5 ring-1 ring-white/10 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Recent Logins</p>
          <p className="mt-2 text-3xl font-black text-white">{loginLogs.length}</p>
          <p className="mt-1 text-xs text-sky-400">
            Latest: {loginLogs[0] ? `@${loginLogs[0].username} (${fmtTime(loginLogs[0].loginAt)})` : "None"}
          </p>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-neutral-900 to-neutral-950 p-5 ring-1 ring-white/10 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Drive Storage</p>
          <p className="mt-2 text-2xl font-black text-white">
            {fmtBytes(quota.usage)} <span className="text-sm font-normal text-neutral-500">/ {quota.limit ? fmtBytes(quota.limit) : "5 TB"}</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-red-500"
              style={{ width: `${quota.limit ? Math.min(100, Math.round((quota.usage / quota.limit) * 100)) : 29}%` }}
            />
          </div>
        </div>
      </section>

      {/* Navigation Tabs + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["overview", "Dashboard Overview"],
              ["users", "Users & View Control"],
              ["watch", `Watch Logs (${watchLogs.length})`],
              ["logins", `Login Logs (${loginLogs.length})`],
              ["drive", "Drive Manager"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { setTab(id); if (id === "drive" && driveItems.length === 0) loadDriveFolder(driveFolder); }}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === id
                  ? "bg-red-600 text-white shadow-md shadow-red-600/20"
                  : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          onClick={refreshAll}
          disabled={refreshing}
          className="rounded-lg border border-white/15 bg-neutral-900 px-4 py-2 text-xs font-semibold text-neutral-200 transition hover:bg-white hover:text-black disabled:opacity-50"
        >
          {refreshing ? "Syncing..." : "↻ Refresh Live Data"}
        </button>
      </div>

      {err && <div className="rounded-lg bg-red-950/80 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/40">{err}</div>}
      {msg && <div className="rounded-lg bg-emerald-950/80 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-500/40">{msg}</div>}

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl bg-neutral-900/80 p-6 ring-1 ring-white/10">
            <h2 className="mb-4 text-lg font-bold">Watch Time by User</h2>
            <div className="space-y-4">
              {users.map((u) => {
                const sec = watchByUser.get(u.username) ?? 0;
                const pct = Math.round((sec / maxUserWatch) * 100);
                return (
                  <div key={u.username}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-neutral-200">
                        {u.name} <span className="text-neutral-500">@{u.username}</span>
                      </span>
                      <span className="text-neutral-400">{fmtDur(sec)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-red-600 to-orange-500"
                        style={{ width: `${Math.max(sec > 0 ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl bg-neutral-900/80 p-6 ring-1 ring-white/10">
            <h2 className="mb-4 text-lg font-bold">Latest Activity</h2>
            <div className="space-y-3">
              {watchLogs.slice(0, 6).map((w) => (
                <div key={w.sessionId} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-950/70 px-4 py-3 ring-1 ring-white/5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{w.fileName}</p>
                    <p className="text-xs text-neutral-400">
                      <span className="text-red-400">@{w.uid}</span> • watched {fmtDur(w.watchedSeconds)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-neutral-500">{fmtTime(w.updatedAt)}</span>
                </div>
              ))}
              {watchLogs.length === 0 && <p className="text-sm text-neutral-500">No watch sessions recorded yet.</p>}
            </div>
          </section>

          <section className="rounded-xl bg-neutral-900/80 p-6 ring-1 ring-white/10 lg:col-span-2">
            <h2 className="mb-4 text-lg font-bold">Recent Sign-Ins</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {loginLogs.slice(0, 6).map((l) => (
                <div key={l.id} className="rounded-lg bg-neutral-950/70 p-4 ring-1 ring-white/5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">@{l.username}</span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-neutral-300">{l.role}</span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-400">{shortDevice(l.userAgent)} • {l.ip}</p>
                  <p className="mt-1 text-xs text-neutral-500">{fmtTime(l.loginAt)}</p>
                </div>
              ))}
              {loginLogs.length === 0 && <p className="text-sm text-neutral-500">No logins recorded yet.</p>}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: USERS & VIEW CONTROL */}
      {tab === "users" && (
        <div className="space-y-8">
          <section className="rounded-xl bg-neutral-900/90 p-6 ring-1 ring-white/10">
            <h2 className="mb-4 text-xl font-bold">Add Family Member / User</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username (e.g. sister)"
                  required
                  className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Display Name"
                  className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 4 chars)"
                  required
                  className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "member" | "admin")}
                  className="rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                >
                  <option value="member">Member (Restricted Folders)</option>
                  <option value="admin">Admin (Full Access)</option>
                </select>
              </div>

              {role === "member" && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">View Control — Allowed Folders</p>
                  <div className="flex flex-wrap gap-2">
                    {folders.map((f) => (
                      <label
                        key={f.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
                          selectedFolders.includes(f.id)
                            ? "border-red-500 bg-red-600/20 text-white"
                            : "border-white/10 bg-neutral-800 text-neutral-300 hover:border-white/30"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedFolders.includes(f.id)}
                          onChange={() => setSelectedFolders((s) => toggle(s, f.id))}
                          className="accent-red-600"
                        />
                        {f.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700">
                + Create User
              </button>
            </form>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-bold">Manage Users ({filteredUsers.length})</h2>
              <input
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search users..."
                className="w-full sm:w-64 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none focus:ring-red-600"
              />
            </div>

            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isEditing = editing === u.username;
                const userWatch = watchByUser.get(u.username) ?? 0;
                return (
                  <div key={u.username} className="rounded-xl bg-neutral-900/90 p-5 ring-1 ring-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-lg font-bold">{u.name}</span>
                          <span className="rounded bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">@{u.username}</span>
                          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${u.role === "admin" ? "bg-red-600/30 text-red-300" : "bg-sky-600/30 text-sky-300"}`}>
                            {u.role}
                          </span>
                          {u.disabled && <span className="rounded bg-yellow-600/30 px-2 py-0.5 text-xs text-yellow-300">Disabled</span>}
                        </div>
                        <p className="mt-1 text-xs text-neutral-400">
                          Last login: <span className="text-neutral-200">{fmtTime(u.lastLoginAt)}</span> • Total watched:{" "}
                          <span className="text-neutral-200">{fmtDur(userWatch)}</span>
                        </p>
                        <p className="mt-1 text-xs text-neutral-400">
                          {u.role === "admin"
                            ? "Full access to all folders"
                            : u.allowedFolderIds.length
                              ? `View access: ${u.allowedFolderIds.map((id) => folderNameMap.get(id) || id).join(", ")}`
                              : "No folders assigned"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => (isEditing ? setEditing(null) : startEdit(u))}
                          className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white hover:text-black"
                        >
                          {isEditing ? "Cancel" : "Edit / Permissions / Password"}
                        </button>
                        {u.username !== currentUsername && (
                          <>
                            <button
                              onClick={() => toggleDisabled(u)}
                              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white hover:text-black"
                            >
                              {u.disabled ? "Enable" : "Disable"}
                            </button>
                            <button
                              onClick={() => handleDelete(u.username)}
                              className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-400 hover:bg-red-600 hover:text-white"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Display Name"
                            className="rounded-lg bg-neutral-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                          />
                          <input
                            type="password"
                            value={editPassword}
                            onChange={(e) => setEditPassword(e.target.value)}
                            placeholder="New password (blank to keep)"
                            className="rounded-lg bg-neutral-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-red-600"
                          />
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value as "member" | "admin")}
                            disabled={u.username === currentUsername}
                            className="rounded-lg bg-neutral-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-red-600 disabled:opacity-50"
                          >
                            <option value="member">Member</option>
                            <option value="admin">Admin</option>
                          </select>
                        </div>

                        {editRole === "member" && (
                          <div className="flex flex-wrap gap-2">
                            {folders.map((f) => (
                              <label
                                key={f.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                                  editFolders.includes(f.id)
                                    ? "border-red-500 bg-red-600/20 text-white"
                                    : "border-white/10 bg-neutral-800 text-neutral-300"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={editFolders.includes(f.id)}
                                  onChange={() => setEditFolders((s) => toggle(s, f.id))}
                                  className="accent-red-600"
                                />
                                {f.name}
                              </label>
                            ))}
                          </div>
                        )}

                        <button
                          onClick={() => saveEdit(u.username)}
                          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                        >
                          Save Changes
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: WATCH LOGS */}
      {tab === "watch" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold">Playback & Watch Duration Logs</h2>
            <input
              value={watchQuery}
              onChange={(e) => setWatchQuery(e.target.value)}
              placeholder="Filter by user or video..."
              className="w-full sm:w-72 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none focus:ring-red-600"
            />
          </div>

          <div className="overflow-x-auto rounded-xl bg-neutral-900/90 ring-1 ring-white/10">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-neutral-950/60 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Video File</th>
                  <th className="px-4 py-3">Time Watched</th>
                  <th className="px-4 py-3">Position / Length</th>
                  <th className="px-4 py-3">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredWatch.map((w) => (
                  <tr key={w.sessionId} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-red-400">@{w.uid}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-white">{w.fileName}</td>
                    <td className="px-4 py-3 font-medium text-emerald-400">{fmtDur(w.watchedSeconds)}</td>
                    <td className="px-4 py-3 text-neutral-400">
                      {fmtDur(w.lastPosition)} {w.duration ? `/ ${fmtDur(w.duration)}` : ""}
                    </td>
                    <td className="px-4 py-3 text-neutral-400">{fmtTime(w.updatedAt)}</td>
                  </tr>
                ))}
                {filteredWatch.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">No watch logs found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: LOGIN LOGS */}
      {tab === "logins" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold">Login Activity Logs</h2>
            <input
              value={loginQuery}
              onChange={(e) => setLoginQuery(e.target.value)}
              placeholder="Filter by user or IP..."
              className="w-full sm:w-72 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none focus:ring-red-600"
            />
          </div>

          <div className="overflow-x-auto rounded-xl bg-neutral-900/90 ring-1 ring-white/10">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-neutral-950/60 text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Device / Browser</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Login Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLogins.map((l) => (
                  <tr key={l.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-white">
                      {l.name} <span className="text-xs text-neutral-400">@{l.username}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs ${l.role === "admin" ? "bg-red-600/30 text-red-300" : "bg-sky-600/30 text-sky-300"}`}>
                        {l.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-300">{shortDevice(l.userAgent)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-neutral-400">{l.ip}</td>
                    <td className="px-4 py-3 text-neutral-400">{fmtTime(l.loginAt)}</td>
                  </tr>
                ))}
                {filteredLogins.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">No login logs found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: DRIVE MANAGER */}
      {tab === "drive" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Google Drive File Manager</h2>
              <p className="text-xs text-neutral-400">
                Used: {fmtBytes(quota.usage)} • Trash: {fmtBytes(quota.usageInDriveTrash)} • Limit: {quota.limit ? fmtBytes(quota.limit) : "Unlimited"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={driveFolder}
                onChange={(e) => loadDriveFolder(e.target.value)}
                className="rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none"
              >
                <option value={rootFolderId}>Main Media Root</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => loadDriveFolder(driveFolder)}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white hover:text-black"
              >
                ↻ Reload
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl bg-neutral-900/90 ring-1 ring-white/10">
            {driveLoading ? (
              <div className="p-8 text-center text-sm text-neutral-400">Loading Drive folder...</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-neutral-950/60 text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {driveItems.map((item) => {
                    const isDir = item.mimeType === "application/vnd.google-apps.folder";
                    const isRenaming = renamingId === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-white/[0.03]">
                        <td className="px-4 py-3 font-medium text-white">
                          {isRenaming && item.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                value={renameVal}
                                onChange={(e) => setRenameVal(e.target.value)}
                                className="rounded bg-neutral-800 px-2 py-1 text-xs text-white outline-none focus:ring-1 focus:ring-red-500"
                              />
                              <button
                                type="button"
                                onClick={() => renameDriveItem(item.id!)}
                                className="rounded bg-red-600 px-2 py-1 text-xs text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="text-xs text-neutral-400"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => isDir && item.id && loadDriveFolder(item.id)}
                              className={`text-left ${isDir ? "text-sky-400 hover:underline" : "text-white"}`}
                            >
                              {isDir ? "📁 " : "🎬 "}
                              {item.name}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-400">{isDir ? "Folder" : "Video"}</td>
                        <td className="px-4 py-3 text-xs text-neutral-400">
                          {item.size ? fmtBytes(Number(item.size)) : "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            {item.id && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => { setRenamingId(item.id!); setRenameVal(item.name || ""); }}
                                  className="rounded border border-white/15 px-2.5 py-1 text-xs hover:bg-white hover:text-black"
                                >
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => trashDriveItem(item.id!, item.name || "item")}
                                  className="rounded border border-red-500/40 px-2.5 py-1 text-xs text-red-400 hover:bg-red-600 hover:text-white"
                                >
                                  Trash
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {driveItems.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-neutral-500">Folder is empty.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

    </div>
  );
}
