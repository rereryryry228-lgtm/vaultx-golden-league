import { useEffect, useRef, useState } from "react";
import { VaultCard } from "@/components/VaultCard";
import { Sheet, goldBtn } from "@/components/Sheet";
import { CARD_SKINS, achievements as achList, REF_MILESTONES, STATUS_SKINS, cardLook, statusName, type ActionResult, type Player } from "@/lib/game";

export function ReferralBlock({ player, link, onOpen }: { player: Player; link: string; onOpen: (url: string) => void }) {
  const [copied, setCopied] = useState(false);
  const f = player.friends_count;
  const next = REF_MILESTONES.find((m) => f < m.friends);
  const pct = Math.min(100, (f / 10) * 100);
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Присоединяйся к VaultX")}`;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/40 bg-[linear-gradient(160deg,oklch(0.22_0.03_80),oklch(0.15_0.01_75))] p-4" aria-label="Пригласить друга">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
        <h4 className="font-display text-sm font-bold tracking-wide text-gold">Друзья</h4>
        <span className="font-display text-xs text-muted-foreground"><b className="text-foreground">{f}</b> / 10</span>
      </div>
      <div className="relative mt-7 mb-2 h-1 rounded-full bg-secondary">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
        {REF_MILESTONES.map((m) => (
          <div key={m.friends} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${m.friends * 10}%` }}>
            <span className={`block size-3 rounded-full border-2 ${f >= m.friends ? "border-primary bg-gold shadow-[0_0_8px_oklch(0.85_0.14_88)]" : "border-border bg-popover"}`} />
            <span className={`absolute -top-5 left-1/2 -translate-x-1/2 font-display text-[10px] font-bold ${f >= m.friends ? "text-gold" : "text-muted-foreground"}`}>{m.friends}</span>
          </div>
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-1.5">
        {REF_MILESTONES.map((m) => (
          <li key={m.friends} className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight ${f >= m.friends ? "border-primary/50 text-foreground" : "border-border/60 text-muted-foreground"}`}>
            <span className="font-display font-bold">{m.friends}</span> · {m.label.replace("Скин карты ", "Карта ").replace("Статус «Новогодний» и карта «Ёлочная»", "Статус и карта «Ёлочная»")}
          </li>
        ))}
      </ul>
      {next && <p className="mt-2 text-[11px] text-muted-foreground">До следующей награды: {next.friends - f}</p>}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <button className={`${goldBtn} py-3 text-base`} onClick={() => onOpen(share)}>Отправить другу</button>
        <button aria-label="Скопировать ссылку" className="rounded-xl border border-primary/50 px-4 text-xs font-bold text-gold active:scale-95"
          onClick={() => { void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
          {copied ? "Готово" : "Копировать"}
        </button>
      </div>
    </section>
  );
}

export function ProfileModal({ player, loadRank, onClose }: { player: Player & { first_name?: string | null }; loadRank: () => Promise<number>; onClose: () => void }) {
  const [rank, setRank] = useState<number | null>(null);
  useEffect(() => { void loadRank().then(setRank); }, []);
  const achievements = achList(player);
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
      <p className="mt-6 text-[10px] leading-relaxed text-muted-foreground/70">Платформа и бот VaultX являются исключительно техническим инструментом для проведения рейтингов и не несут ответственности за организацию розыгрышей, условия и выдачу призов со стороны авторов каналов.</p>
    </Sheet>
  );
}

export type PublicPlayer = { tg_id: number; username: string; card_no: number; xp: number; level: number; friends_count: number; active_card_skin: string | null; active_status_skin: string | null; rank: number };

export function PublicProfileModal({ load, onClose }: { load: () => Promise<PublicPlayer | null>; onClose: () => void }) {
  const [p, setP] = useState<PublicPlayer | null | undefined>(undefined);
  useEffect(() => { void load().then(setP); }, []);
  return (
    <Sheet title="Профиль игрока" onClose={onClose}>
      {p === undefined ? <p className="py-10 text-center text-sm text-muted-foreground">Загрузка…</p>
        : p === null ? <p className="py-10 text-center text-sm text-muted-foreground">Игрок не найден</p> : (
        <>
          <div className="mx-auto w-[88%] py-3 [perspective:900px]">
            <div className="anim-sway"><VaultCard compact username={p.username} cardNo={p.card_no} level={p.level} look={cardLook(p)} /></div>
          </div>
          <div className="mt-3 text-center">
            <p className="truncate font-display text-lg font-bold">@{p.username}</p>
            <p className="text-xs text-muted-foreground">#{String(p.card_no).padStart(4, "0")} · {statusName(p)}</p>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2">
            {([["Уровень", `LVL ${p.level}`], ["XP", `${p.xp}`], ["Место", `${p.rank}`], ["Друзей", `${p.friends_count}`]] as const).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-secondary/60 p-3">
                <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                <dd className="mt-0.5 font-display text-sm font-semibold text-gold">{v}</dd>
              </div>
            ))}
          </dl>
          <h4 className="mb-2 mt-5 text-sm font-bold">Достижения</h4>
          <ul className="flex flex-wrap gap-1.5">
            {achList(p).map((a) => <li key={a} className="rounded-full border border-primary/40 px-3 py-1 text-xs">{a}</li>)}
          </ul>
        </>
      )}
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
  const [pos, setPos] = useState(0);
  const [settled, setSettled] = useState(0);
  const [moving, setMoving] = useState(false);
  const activeName = statusName(player);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const i = STATUS_SKINS.findIndex((s) => s.name === activeName);
    if (i > 0) { el.scrollTop = i * ROW; setSettled(i); setPos(i); }
    let t: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      clearTimeout(t);
      const n = Math.min(STATUS_SKINS.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
      setSettled(n); setMoving(false);
    };
    const onScroll = () => { setPos(el.scrollTop / ROW); setMoving(true); clearTimeout(t); t = setTimeout(settle, 180); };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", settle);
    return () => { clearTimeout(t); el.removeEventListener("scroll", onScroll); el.removeEventListener("scrollend", settle); };
  }, []);
  const cur = STATUS_SKINS[settled]!;
  return (
    <div>
      <div className="relative mx-auto my-4 w-full max-w-xs [perspective:600px]">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-11 -translate-y-1/2 rounded-xl border border-primary/60 bg-accent/30" />
        <div ref={ref} data-testid="status-wheel" className="no-scrollbar h-[220px] snap-y snap-mandatory overflow-y-auto py-[88px] [mask:linear-gradient(transparent,#000_30%,#000_70%,transparent)]">
          {STATUS_SKINS.map((s, i) => {
            const d = i - pos;
            return (
              <div key={s.id} onClick={() => ref.current?.scrollTo({ top: i * ROW, behavior: "smooth" })}
                className={`flex h-11 snap-center snap-always items-center justify-center font-display text-base font-semibold ${s.unlocked(player) ? "" : "text-muted-foreground/50"}`}
                style={{ transform: `rotateX(${Math.max(-3, Math.min(3, d)) * -22}deg)`, opacity: 1 - Math.min(0.7, Math.abs(d) * 0.3) }}>
                {s.name}
              </div>
            );
          })}
        </div>
      </div>
      {cur.unlocked(player)
        ? <button className={`${goldBtn} w-full`} disabled={moving || activeName === cur.name} onClick={() => onPick(cur.id)}>{activeName === cur.name ? "Выбрано" : `Выбрать: ${cur.name}`}</button>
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
