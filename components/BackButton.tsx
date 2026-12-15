"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const STACK_KEY = "hmh_nav_stack";

function getParentFallback(pathname: string): string {
  if (pathname.startsWith("/playlists/")) return "/playlists";
  if (
    pathname.startsWith("/folder/") ||
    pathname.startsWith("/watch/") ||
    pathname.startsWith("/playlists") ||
    pathname.startsWith("/history") ||
    pathname.startsWith("/requests") ||
    pathname.startsWith("/upload") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/party/")
  ) {
    return "/";
  }
  return "/";
}

export default function BackButton({ fallback }: { fallback?: string }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!pathname || pathname === "/login") return;
    try {
      const raw = sessionStorage.getItem(STACK_KEY);
      const stack: string[] = raw ? JSON.parse(raw) : [];
      if (stack[stack.length - 1] !== pathname) {
        // Avoid A -> B -> A ping-pong by trimming if returning to previous entry
        if (stack.length >= 2 && stack[stack.length - 2] === pathname) {
          stack.pop();
        } else {
          stack.push(pathname);
        }
        sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-20)));
      }
    } catch {}
  }, [pathname]);

  function goBack() {
    try {
      const raw = sessionStorage.getItem(STACK_KEY);
      const stack: string[] = raw ? JSON.parse(raw) : [];
      if (stack.length >= 2) {
        stack.pop(); // remove current
        const prev = stack[stack.length - 1];
        sessionStorage.setItem(STACK_KEY, JSON.stringify(stack));
        if (prev && prev !== pathname && prev !== "/login") {
          router.push(prev);
          return;
        }
      }
    } catch {}
    router.push(fallback || getParentFallback(pathname));
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white hover:text-black sm:px-3"
    >
      <span className="text-sm leading-none">←</span>
      <span className="hidden sm:inline">Back</span>
    </button>
  );
}
