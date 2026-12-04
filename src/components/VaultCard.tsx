import { useRef, useState } from "react";

const BG: Record<number, string> = { 1: "var(--card-l1)", 2: "var(--card-l2)", 3: "var(--card-l3)" };

export function VaultCard({ username, cardNo, level }: { username: string; cardNo: number; level: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const dark = level !== 1;
  const ink = dark ? "text-primary-foreground" : "text-gold";

  const move = (cx: number, cy: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setTilt({ x: ((cy - r.top) / r.height - 0.5) * -18, y: ((cx - r.left) / r.width - 0.5) * 18 });
  };
  const reset = () => setTilt({ x: 0, y: 0 });

  return (
    <div className="anim-rise [perspective:900px]">
      <div
        ref={ref}
        data-testid="vault-card"
        onMouseMove={(e) => move(e.clientX, e.clientY)}
        onMouseLeave={reset}
        onTouchMove={(e) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }}
        onTouchEnd={reset}
        className="relative aspect-[1.586] w-full overflow-hidden rounded-3xl shadow-[var(--shadow-gold)] transition-transform duration-200 ease-out"
        style={{ background: BG[level] ?? BG[1], transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        <div className="pointer-events-none absolute inset-0 opacity-30 [background:repeating-linear-gradient(115deg,transparent_0_6px,oklch(1_0_0/6%)_6px_7px)]" />
        <div className="anim-holo pointer-events-none absolute inset-y-0 left-0 w-1/3 [background:linear-gradient(90deg,transparent,oklch(1_0_0/35%),transparent)]" />
        {level === 3 &&
          Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="anim-spark pointer-events-none absolute size-1.5 rounded-full bg-background/70"
              style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.35}s` }}
            />
          ))}
        <div className={`relative flex h-full flex-col justify-between p-5 ${ink}`}>
          <div className="flex items-start justify-between font-display">
            <span className="text-lg font-extrabold tracking-[0.2em]">VAULTX</span>
            <span className="text-sm font-semibold opacity-90">#{String(cardNo).padStart(4, "0")}</span>
          </div>
          <svg viewBox="0 0 64 48" className="mx-auto h-16 w-20 drop-shadow-lg" fill="currentColor" aria-hidden>
            <path d="M4 14l14 12L32 4l14 22 14-12-6 28H10z" opacity=".95" />
            <rect x="10" y="44" width="44" height="4" rx="2" />
            <circle cx="4" cy="12" r="3" /><circle cx="32" cy="3" r="3" /><circle cx="60" cy="12" r="3" />
          </svg>
          <div className="flex items-end justify-between gap-2">
            <span className="min-w-0 truncate font-semibold">@{username}</span>
            <span className={`shrink-0 rounded-full px-3 py-1 font-display text-xs font-extrabold ${dark ? "bg-primary-foreground/85 text-gold" : "bg-gold text-primary-foreground"}`}>
              LVL {level}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
