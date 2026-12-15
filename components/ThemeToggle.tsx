"use client";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setLight(document.documentElement.classList.contains("light"));
    });
    return () => cancelAnimationFrame(id);
  }, []);

  function toggle() {
    const next = !light;
    document.documentElement.classList.toggle("light", next);
    localStorage.setItem("hmh_theme", next ? "light" : "dark");
    setLight(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle Light/Dark Mode"
      className="rounded-lg border border-white/25 px-3 py-1 text-xs font-semibold text-neutral-200 transition hover:bg-white hover:text-black"
    >
      {light ? "🌙 Dark" : "☀️ Light"}
    </button>
  );
}
