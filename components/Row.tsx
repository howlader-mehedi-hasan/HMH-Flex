"use client";
import { useRef } from "react";
import Link from "next/link";

export default function Row({ title, href, children }: { title: string; href?: string | null; children: React.ReactNode }) {
  const r = useRef<HTMLDivElement>(null);
  const go = (d: number) => r.current?.scrollBy({ left: d * r.current.clientWidth * 0.85, behavior: "smooth" });
  return (
    <section className="group/row fadein relative">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">
        {href ? <Link href={href} className="transition hover:text-red-500">{title} <span className="text-sm text-neutral-400">See all ›</span></Link> : title}
      </h2>
      <button aria-label="Previous" onClick={() => go(-1)} className="absolute left-0 top-1/2 z-20 hidden h-24 w-10 bg-black/60 text-3xl opacity-0 transition hover:bg-black/80 group-hover/row:opacity-100 md:block">‹</button>
      <div ref={r} className="no-scrollbar flex snap-x gap-3 overflow-x-auto scroll-smooth py-3">{children}</div>
      <button aria-label="Next" onClick={() => go(1)} className="absolute right-0 top-1/2 z-20 hidden h-24 w-10 bg-black/60 text-3xl opacity-0 transition hover:bg-black/80 group-hover/row:opacity-100 md:block">›</button>
    </section>
  );
}
