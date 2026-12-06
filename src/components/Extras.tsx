import { useEffect, useRef, useState } from "react";
import { VaultCard } from "@/components/VaultCard";
import { Sheet, goldBtn } from "@/components/Sheet";
import { CARD_SKINS, LEAGUES, REF_MILESTONES, STATUS_SKINS, cardLook, statusName, type ActionResult, type Player } from "@/lib/game";

export function ReferralBlock({ player, link, onOpen }: { player: Player; link: string; onOpen: (url: string) => void }) {
  const [copied, setCopied] = useState(false);
  const f = player.friends_count;
  const next = REF_MILESTONES.find((m) => f < m.friends);
  const pct = Math.min(100, (f / 10) * 100);
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Присоединяйся к VaultX")}`;
  return (
    <section className="rounded-2xl border border-primary/50 bg-accent/60 p-4" aria-label="Пригласить друга">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
        <h4 className="font-display text-sm font-bold text-gold">Пригласить друга</h4>
        <span className="text-xs text-muted-foreground">Друзей: <b className="text-foreground">{f}</b></span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Друг засчитывается, когда выполнит первое действие: заберёт награду, введёт код или выполнит задание.</p>
      <p className="mt-3 truncate rounded-xl bg-secondary px-3 py-2 font-mono text-[11px]">{link}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className={goldBtn} onClick={() => onOpen(share)}>Отправить другу</button>
        <button className="rounded-xl border border-primary/50 px-3 py-2 text-sm font-bold text-gold active:scale-95"
          onClick={() => { void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
          {copied ? "Скопировано" : "Скопировать ссылку"}
        </button>
      </div>
      <div className="relative mt-6 mb-1 h-1.5 rounded-full bg-secondary">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
        {REF_MILESTONES.map((m) => (
          <span key={m.friends} className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${f >= m.friends ? "border-primary bg-gold" : "border-border bg-secondary"}`} style={{ left: `${m.friends * 10}%` }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {REF_MILESTONES.map((m) => (
          <li key={m.friends} className={`grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs ${f >= m.friends ? "" : "text-muted-foreground"}`}>
            <span className="font-bold">{m.friends} {m.friends === 1 ? "друг" : m.friends < 5 ? "друга" : "друзей"}</span>
            <span className="min-w-0 truncate">{m.label}</span>
            <span className={f >= m.friends ? "font-bold text-success" : ""}>{f >= m.friends ? "Получено" : `ещё ${m.friends - f}`}</span>
          </li>
        ))}
      </ul>
      {!next && <p className="mt-2 text-xs font-semibold text-gold">Все награды за друзей получены</p>}
    </section>
  );
}

export function ProfileModal({ player, loadRank, onClose }: { player: Player & { first_name?: string | null }; loadRank: () => Promise<number>; onClose: () => void }) {
  const [rank, setRank] = useState<number | null>(null);
  useEffect(() => { void loadRank().then(setRank); }, []);
  const achievements = [
    ...LEAGUES.slice(0, player.level).map((n, i) => `Карта ${n} · LVL ${i + 1}`),
    ...(player.friends_count >= 3 ? ["Скин карты «Леденец»"] : []),
    ...(player.friends_count >= 10 ? ["Скин карты «Ёлочная»", "Статус «Новогодний»"] : []),
  ];
  const rows: [string, string][] = [
    ["Уровень карты", `LVL ${player.level}`],
    ["Баланс", `${player.xp} XP`],
    ["Всего заработано", `${player.total_earned_xp} XP`],
    ["Место в рейтинге", rank ? `${rank}` : "…"],
    ["Приглашено друзей", `${player.friends_count}`],
    ["Выполнено заданий", `${player.tasks_done.length}`],
    ["Активировано кодов", `${player.used_codes.length}`],
    ["Статус", statusName(player)],
  ];
  return (
    <Sheet title="Профиль" onClose={onClose}>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold">{player.first_name || player.username}</p>
          <p className="truncate text-sm text-muted-foreground">@{player.username}</p>
        </div>
        <span className="font-display text-sm font-bold text-gold">#{String(player.card_no).padStart(4, "0")}</span>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-secondary/60 p-3">
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 font-display text-sm font-semibold text-gold">{v}</dd>
          </div>
        ))}
      </dl>
      <h4 className="mb-2 mt-5 text-sm font-bold">Достижения</h4>
      <ul className="flex flex-wrap gap-1.5">
        {achievements.map((a) => <li key={a} className="rounded-full border border-primary/40 px-3 py-1 text-xs">{a}</li>)}
      </ul>
    </Sheet>
  );
}

function useCenterIndex(ref: React.RefObject<HTMLDivElement | null>, axis: "x" | "y", count: number) {
  const [pos, setPos] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const on = () => {
      const size = axis === "x" ? el.scrollWidth / count : el.scrollHeight / count;
      setPos((axis === "x" ? el.scrollLeft : el.scrollTop) / size);
    };
    on(); el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, [count]);
  return pos;
}

function CardCarousel({ player, onPick }: { player: Player; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useCenterIndex(ref, "x", CARD_SKINS.length);
  const idx = Math.min(CARD_SKINS.length - 1, Math.max(0, Math.round(pos)));
  const cur = CARD_SKINS[idx]!;
  const active = CARD_SKINS.find((s) => s.look === cardLook(player))?.id;
  useEffect(() => {
    const el = ref.current; const i = CARD_SKINS.findIndex((s) => s.id === active);
    if (el && i > 0) el.scrollLeft = (el.scrollWidth / CARD_SKINS.length) * i;
  }, []);
  return (
    <div>
      <div ref={ref} className="no-scrollbar -mx-5 flex snap-x snap-mandatory overflow-x-auto px-[18%] py-6 [perspective:1000px]">
        {CARD_SKINS.map((s, i) => {
          const d = i - pos;
          const open = s.unlocked(player);
          return (
            <div key={s.id} className="w-[64vw] max-w-[260px] shrink-0 snap-center px-1" data-testid={`skin-${s.id}`}>
              <div className="anim-float transition-transform duration-150" style={{ animationDelay: `${i * 0.4}s`, transform: `rotateY(${Math.max(-1, Math.min(1, d)) * -28}deg) scale(${1 - Math.min(1, Math.abs(d)) * 0.18})`, opacity: open ? 1 : 0.45 }}>
                <VaultCard compact username={player.username} cardNo={player.card_no} level={player.level} look={s.look} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-center font-display text-sm font-semibold">{cur.name}</p>
      <div className="mt-3">
        {cur.unlocked(player)
          ? <button className={`${goldBtn} w-full`} disabled={active === cur.id} onClick={() => onPick(cur.id)}>{active === cur.id ? "Выбрано" : "Выбрать"}</button>
          : <p className="rounded-xl border border-border py-2 text-center text-sm text-muted-foreground">{cur.need}</p>}
      </div>
    </div>
  );
}

const ROW = 44;
function StatusWheel({ player, onPick }: { player: Player; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useCenterIndex(ref, "y", STATUS_SKINS.length);
  const idx = Math.min(STATUS_SKINS.length - 1, Math.max(0, Math.round(pos)));
  const cur = STATUS_SKINS[idx]!;
  const activeName = statusName(player);
  useEffect(() => {
    const i = STATUS_SKINS.findIndex((s) => s.name === activeName);
    if (ref.current && i > 0) ref.current.scrollTop = i * ROW;
  }, []);
  return (
    <div>
      <div className="relative mx-auto my-4 w-full max-w-xs [perspective:600px]">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-11 -translate-y-1/2 rounded-xl border border-primary/60 bg-accent/30" />
        <div ref={ref} className="no-scrollbar h-[220px] snap-y snap-mandatory overflow-y-auto py-[88px] [mask:linear-gradient(transparent,#000_30%,#000_70%,transparent)]">
          {STATUS_SKINS.map((s, i) => {
            const d = i - pos;
            return (
              <div key={s.id} className={`flex h-11 snap-center items-center justify-center font-display text-base font-semibold ${s.unlocked(player) ? "" : "text-muted-foreground/50"}`}
                style={{ transform: `rotateX(${Math.max(-3, Math.min(3, d)) * -22}deg)`, opacity: 1 - Math.min(0.7, Math.abs(d) * 0.3) }}>
                {s.name}
              </div>
            );
          })}
        </div>
      </div>
      {cur.unlocked(player)
        ? <button className={`${goldBtn} w-full`} disabled={activeName === cur.name} onClick={() => onPick(cur.id)}>{activeName === cur.name ? "Выбрано" : "Выбрать"}</button>
        : <p className="rounded-xl border border-border py-2 text-center text-sm text-muted-foreground">{cur.need}</p>}
    </div>
  );
}

export function SkinsModal({ player, onClose, onPick }: { player: Player; onClose: () => void; onPick: (kind: "card" | "status", id: string) => Promise<boolean | ActionResult> | void }) {
  const [tab, setTab] = useState<"card" | "status">("card");
  return (
    <Sheet title="Скины" onClose={onClose}>
      <div role="tablist" className="mx-auto grid w-56 grid-cols-2 gap-1 rounded-full bg-secondary p-1">
        {(["card", "status"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-full py-1.5 text-xs font-bold transition ${tab === t ? "bg-gold text-primary-foreground" : "text-muted-foreground"}`}>
            {t === "card" ? "Карты" : "Статусы"}
          </button>
        ))}
      </div>
      {tab === "card" ? <CardCarousel player={player} onPick={(id) => void onPick("card", id)} /> : <StatusWheel player={player} onPick={(id) => void onPick("status", id)} />}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Скины меняют только внешний вид и не влияют на уровень, XP и рейтинг.</p>
    </Sheet>
  );
}
