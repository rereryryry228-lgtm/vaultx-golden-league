import { useRef, useState } from "react";

const BG: Record<string, string> = { candy: "var(--card-candy)", pine: "var(--card-pine)", 1: "var(--card-l1)", 2: "var(--card-l2)", 3: "var(--card-l3)", 4: "var(--card-l4)", 5: "var(--card-l5)" };
const TEETH: Record<number, number> = { 1: 3, 2: 3, 3: 5, 4: 7, 5: 9 };

function Crown({ teeth, level }: { teeth: number; level: number }) {
  const step = 84 / (teeth - 1);
  let d = "M8 58 L8 14";
  for (let i = 1; i < teeth; i++) {
    const x = 8 + i * step;
    d += ` L${x - step / 2} 38 L${x} 14`;
  }
  d += " L92 58 Z";
  const anim = level >= 4;
  return (
    <svg viewBox="0 0 100 72" className={`mx-auto h-16 w-24 ${anim ? "anim-crown" : ""}`} aria-hidden>
      <defs>
        <linearGradient id={`cg${level}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="1" />
          <stop offset=".5" stopColor="currentColor" stopOpacity={anim ? 0.55 : 0.9}>
            {anim && <animate attributeName="offset" values=".1;.9;.1" dur="3s" repeatCount="indefinite" />}
          </stop>
          <stop offset="1" stopColor="currentColor" stopOpacity="1" />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#cg${level})`} stroke={level === 5 ? "white" : "none"} strokeWidth={level === 5 ? 1.5 : 0} strokeLinejoin="round" />
      {level === 5 && <path d={d} fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" pathLength={100} className="anim-trace" />}
      <rect x="8" y="62" width="84" height="6" rx="3" fill="currentColor" stroke={level === 5 ? "white" : "none"} strokeWidth="1" />
      {Array.from({ length: teeth }).map((_, i) => (
        <circle key={i} cx={8 + i * step} cy={10} r={teeth > 5 ? 2.6 : 3.4} fill="currentColor" />
      ))}
    </svg>
  );
}

export type Look = number | "candy" | "pine";

/** level = real LVL shown on the badge; look = visual skin only. */
export function VaultCard({ username, cardNo, level, look = level, compact = false }: { username: string; cardNo: number; level: number; look?: Look; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const special = typeof look === "string" ? look : null;
  // lv drives the visual tier; special skins always use a 3-tooth crown.
  const lv = special ? 0 : Math.min(Math.max(look as number, 1), 5);
  const lightInk = lv === 1 || lv === 5 || special === "pine";
  const ink = special === "candy" ? "text-[oklch(0.32_0.14_25)]" : lv === 5 ? "text-white" : lightInk ? "text-gold" : "text-primary-foreground";

  const move = (cx: number, cy: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setTilt({ x: ((cy - r.top) / r.height - 0.5) * -18, y: ((cx - r.left) / r.width - 0.5) * 18 });
  };
  const reset = () => setTilt({ x: 0, y: 0 });

  return (
    <div className={compact ? "[perspective:900px]" : "anim-rise [perspective:900px]"}>
      <div
        ref={ref}
        data-testid="vault-card"
        onMouseMove={(e) => move(e.clientX, e.clientY)}
        onMouseLeave={reset}
        onTouchMove={(e) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }}
        onTouchEnd={reset}
        className={`relative aspect-[1.586] w-full rounded-3xl transition-transform duration-200 ease-out ${lv === 3 ? "shadow-[0_0_50px_-8px_oklch(0.8_0.15_80/70%)]" : lv === 4 ? "shadow-[0_0_40px_-10px_oklch(0.85_0.1_220/60%)]" : lv === 5 ? "shadow-[0_0_50px_-10px_oklch(0.6_0.2_300/70%)]" : "shadow-[var(--shadow-gold)]"}`}
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        {lv === 5 && <div className="card-orbit pointer-events-none absolute -inset-px rounded-3xl" />}
        <div className="absolute inset-0 overflow-hidden rounded-3xl" style={{ background: BG[special ?? lv] }}>
          <div className="pointer-events-none absolute inset-0 opacity-30 [background:repeating-linear-gradient(115deg,transparent_0_6px,oklch(1_0_0/6%)_6px_7px)]" />
          {lv === 4 && <div className="anim-facets pointer-events-none absolute inset-0 opacity-50 [background:conic-gradient(from_30deg_at_30%_40%,transparent,oklch(0.95_0.05_200/50%),transparent_30%,oklch(0.9_0.08_280/40%),transparent_60%,oklch(0.95_0.05_160/40%),transparent)]" />}
          <div className={`anim-holo pointer-events-none absolute inset-y-0 left-0 w-1/3 ${lv === 2 ? "[background:linear-gradient(90deg,transparent,oklch(1_0_0/60%),transparent)]" : "[background:linear-gradient(90deg,transparent,oklch(1_0_0/30%),transparent)]"}`} />
          {lv === 5 && <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-white/90 ring-inset" />}
        </div>
        {special === "candy" && <div className="pointer-events-none absolute inset-0 rounded-3xl bg-white/35" />}
        <div className={`relative flex h-full flex-col justify-between ${compact ? "p-3 text-[11px]" : "p-5"} ${ink}`}>
          <div className="flex items-start justify-between font-display">
            <span className="text-lg font-extrabold tracking-[0.2em]">VAULTX</span>
            <span className="text-sm font-semibold">#{String(cardNo).padStart(4, "0")}</span>
          </div>
          <Crown teeth={special ? 3 : TEETH[lv]!} level={lv} />
          <div className="flex items-end justify-between gap-2">
            <span className="min-w-0 truncate font-semibold">@{username}</span>
            <span className={`shrink-0 rounded-full px-3 py-1 font-display text-xs font-extrabold ${special === "candy" ? "bg-white text-[oklch(0.45_0.18_25)]" : lv === 5 ? "bg-white text-black" : lightInk ? "bg-gold text-primary-foreground" : "bg-primary-foreground/85 text-gold"}`}>
              LVL {level}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
