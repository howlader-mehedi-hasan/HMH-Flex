"use client";
import { useState } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";

export default function Login() {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const username = fd.get("username");
    const password = fd.get("password");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    setBusy(false);
    if (r.ok) location.href = "/";
    else setErr("Invalid username or password");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[#141414] px-4">
      <div className="absolute right-6 top-6">
        <ThemeToggle />
      </div>
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl bg-neutral-900/90 p-8 ring-1 ring-white/10">
        <div className="pb-1"><Logo size="lg" /></div>
        <p className="text-sm text-neutral-400">Sign in with your personal account</p>
        <input
          name="username"
          type="text"
          placeholder="Username (e.g. admin)"
          autoComplete="username"
          autoFocus
          required
          className="w-full rounded-lg bg-neutral-800 px-4 py-3 text-white outline-none focus:ring-2 focus:ring-red-600"
        />
        <div className="relative">
          <input
            name="password"
            type={showPw ? "text" : "password"}
            placeholder="Password"
            autoComplete="current-password"
            required
            className="w-full rounded-lg bg-neutral-800 py-3 pl-4 pr-16 text-white outline-none focus:ring-2 focus:ring-red-600"
          />
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-neutral-400 transition hover:text-white"
          >
            {showPw ? "Hide" : "Show"}
          </button>
        </div>
        {err && <p className="text-sm text-red-500">{err}</p>}
        <button
          disabled={busy}
          className="w-full rounded-lg bg-red-600 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}
