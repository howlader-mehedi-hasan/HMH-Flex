export default function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizeCls =
    size === "lg"
      ? "h-24 w-auto rounded-lg shadow-xl ring-1 ring-white/15"
      : size === "sm"
        ? "h-8 w-auto rounded-md shadow-sm ring-1 ring-white/10"
        : "h-9 sm:h-10 w-auto rounded-md shadow-md ring-1 ring-white/15";

  return (
    <span className="inline-flex items-center select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.jpg" alt="HMH FLEX" className={sizeCls} />
    </span>
  );
}
