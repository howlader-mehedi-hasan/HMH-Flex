"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ThemeToggle from "./ThemeToggle";
import Logo from "./Logo";
import BackButton from "./BackButton";

type LastPlayback = { fileId: string; fileName: string; position: number; updatedAt: number };

type SearchHit = {
  id: string;
  cleanName: string;
  folderName: string;
  isFolder: boolean;
};

export default function Nav({ user }: { user?: { name: string; username?: string; role: string } | null }) {
  const pathname = usePathname();
  const [solid, setSolid] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPlay, setLastPlay] = useState<LastPlayback | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    fetch("/api/progress/last")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.last?.fileId) setLastPlay(d.last); })
      .catch(() => {});
  }, [pathname]);

  const fmtPos = (sec: number) => {
    const m = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${m}:${String(rem).padStart(2, "0")}`;
  };

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 32);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const t = setTimeout(async () => {
      setSearching(true);
      const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
      if (r?.ok) {
        const d = await r.json().catch(() => ({}));
        setHits(d.results ?? []);
      }
      setSearching(false);
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const navLinks = [
    { href: "/", label: "Home", active: pathname === "/" },
    { href: "/#collections", label: "Collections", active: pathname.startsWith("/folder/") },
    { href: "/#continue-watching", label: "Continue Watching", active: false },
    ...(user?.role === "admin"
      ? [
          { href: "/upload", label: "Upload", active: pathname.startsWith("/upload") },
          { href: "/admin", label: "Command Center", active: pathname.startsWith("/admin") },
        ]
      : []),
  ];

  const initial = (user?.name || user?.username || "U").charAt(0).toUpperCase();

  return (
    <>
      <header
        className={`fixed top-0 z-40 w-full transition-all duration-300 ${
          solid
            ? "nav-solid bg-[#141414]/90 backdrop-blur-md shadow-lg border-b border-white/10"
            : "bg-gradient-to-b from-black/90 via-black/50 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-4 md:gap-4 md:px-10">
          {/* Left: Brand + Desktop Links */}
          <div className="flex items-center gap-3 md:gap-6">
            {pathname !== "/" && <BackButton />}
            <Link href="/" className="transition-opacity hover:opacity-90">
              <Logo size="md" />
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              {navLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    l.active
                      ? "bg-white/15 text-white font-semibold"
                      : "text-neutral-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Right: Search, Theme, Profile */}
          <div className="flex items-center gap-2">
            <div ref={searchBoxRef} className="relative">
              {searchOpen ? (
                <div className="flex items-center gap-2 rounded-full border border-white/25 bg-black/80 px-3 py-1.5 backdrop-blur-md">
                  <span className="text-xs text-neutral-400">🔍</span>
                  <input
                    ref={searchInputRef}
                    value={query}
                    onChange={(e) => { const v = e.target.value; setQuery(v); if (!v.trim()) { setHits([]); setSearching(false); } }}
                    placeholder="Search..."
                    className="w-36 bg-transparent text-sm text-white outline-none placeholder:text-neutral-400 sm:w-64"
                  />
                  {query && (
                    <button type="button" onClick={() => { setQuery(""); setHits([]); setSearching(false); }} className="text-xs text-neutral-400 hover:text-white">
                      ✕
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(true);
                    setTimeout(() => searchInputRef.current?.focus(), 20);
                  }}
                  className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs text-neutral-200 transition hover:bg-white/15 sm:px-3"
                  title="Search (Press / or Cmd+K)"
                >
                  <span>🔍</span>
                  <span className="hidden sm:inline">Search</span>
                  <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-neutral-400 md:inline">⌘K</kbd>
                </button>
              )}

              {searchOpen && query.trim().length > 0 && (
                <div className="nav-search-panel fixed inset-x-3 top-16 mt-1 overflow-hidden rounded-xl border border-white/15 bg-neutral-900/95 shadow-2xl backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
                  {searching ? (
                    <div className="px-4 py-5 text-center text-xs text-neutral-400">Searching Drive library...</div>
                  ) : hits.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-neutral-400">No matches for &ldquo;{query}&rdquo;</div>
                  ) : (
                    <div className="max-h-[70vh] divide-y divide-white/5 overflow-y-auto sm:max-h-96">
                      {hits.map((h) => (
                        <Link
                          key={h.id}
                          href={h.isFolder ? `/folder/${h.id}` : `/watch/${h.id}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/10"
                        >
                          <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-neutral-800 text-lg">
                            {h.isFolder ? (
                              "📁"
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={`/api/thumb/${h.id}`} alt="" className="h-full w-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{h.cleanName}</p>
                            <p className="truncate text-xs text-neutral-400">
                              {h.isFolder ? "Collection" : `in ${h.folderName}`}
                            </p>
                          </div>
                          <span className="text-xs text-red-500">{h.isFolder ? "Open →" : "▶"}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {lastPlay && (
            <Link
              href={`/watch/${lastPlay.fileId}`}
              title={`Resume: ${lastPlay.fileName || "Last Video"} (${fmtPos(lastPlay.position)})`}
              className="hidden items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-red-600 md:inline-flex"
            >
              <span>▶</span>
              <span>Last Playback</span>
            </Link>
          )}

          <ThemeToggle />

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-white/20 bg-white/5 py-1 pl-1 pr-2 transition hover:bg-white/15 sm:pr-2.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-xs font-semibold text-neutral-200 sm:inline">
                  {user?.name || "Account"}
                </span>
                <span className="text-[10px] text-neutral-400">▾</span>
              </button>

              {menuOpen && (
                <div className="nav-search-panel absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-white/15 bg-neutral-900/95 shadow-2xl backdrop-blur-xl">
                  <div className="border-b border-white/10 px-4 py-3">
                    <p className="text-sm font-bold text-white">{user?.name || "User"}</p>
                    <p className="text-xs text-neutral-400">
                      {user?.username ? `@${user.username} • ` : ""}
                      <span className="uppercase text-red-400">{user?.role || "member"}</span>
                    </p>
                  </div>
                  <div className="p-1.5 text-sm">
                    <Link href="/" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                      🏠 Home Library
                    </Link>
                    <Link href="/playlists" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                      🎶 My Playlists
                    </Link>
                    <Link href="/history" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                      🕒 Watch History
                    </Link>
                    <Link href="/requests" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                      🎬 Request Movie
                    </Link>
                    {lastPlay && (
          <Link
            href={`/watch/${lastPlay.fileId}`}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 text-[11px] font-semibold ${
              pathname === `/watch/${lastPlay.fileId}` ? "text-red-500" : "text-red-400"
            }`}
          >
            <span className="text-base">▶</span>
            <span>Last Play</span>
          </Link>
        )}
        {user?.role === "admin" && (
                      <>
                        <Link href="/upload" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                          ☁️ Upload to Drive
                        </Link>
                        <Link href="/admin" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-neutral-200 hover:bg-white/10">
                          🛡️ Command Center
                        </Link>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/logout", { method: "POST" });
                        location.href = "/login";
                      }}
                      className="mt-1 block w-full rounded-lg px-3 py-2 text-left text-red-400 hover:bg-red-600/20"
                    >
                      ↪ Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="hidden rounded-lg border border-white/20 px-2.5 py-1.5 text-sm text-neutral-200 md:inline-block lg:hidden"
              aria-label="Menu"
            >
              {mobileOpen ? "✕" : "☰"}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="nav-solid hidden flex-col gap-1 border-t border-white/10 bg-[#141414]/95 px-4 py-3 backdrop-blur-md md:flex lg:hidden">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  l.active ? "bg-red-600 text-white" : "text-neutral-300 hover:bg-white/10"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav className="nav-solid fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#141414]/95 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname === "/" ? "text-red-500" : "text-neutral-400"
          }`}
        >
          <span className="text-base">🏠</span>
          <span>Home</span>
        </Link>
        <Link
          href="/#collections"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname.startsWith("/folder/") ? "text-red-500" : "text-neutral-400"
          }`}
        >
          <span className="text-base">🎬</span>
          <span>Collections</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setSearchOpen(true);
            setTimeout(() => searchInputRef.current?.focus(), 40);
          }}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            searchOpen ? "text-red-500" : "text-neutral-400"
          }`}
        >
          <span className="text-base">🔍</span>
          <span>Search</span>
        </button>
        {lastPlay && (
          <Link
            href={`/watch/${lastPlay.fileId}`}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 text-[11px] font-semibold ${
              pathname === `/watch/${lastPlay.fileId}` ? "text-red-500" : "text-red-400"
            }`}
          >
            <span className="text-base">▶</span>
            <span>Last Play</span>
          </Link>
        )}
        {user?.role === "admin" && (
          <>
            <Link
              href="/upload"
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
                pathname.startsWith("/upload") ? "text-red-500" : "text-neutral-400"
              }`}
            >
              <span className="text-base">☁️</span>
              <span>Upload</span>
            </Link>
            <Link
              href="/admin"
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
                pathname.startsWith("/admin") ? "text-red-500" : "text-neutral-400"
              }`}
            >
              <span className="text-base">🛡️</span>
              <span>Admin</span>
            </Link>
          </>
        )}
      </nav>
    </>
  );
}
