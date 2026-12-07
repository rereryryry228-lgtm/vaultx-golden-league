import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { VaultCard } from "@/components/VaultCard";
import { Sheet, goldBtn } from "@/components/Sheet";
import { DAILY_REWARDS, DAY_MS, MAX_LEVEL, TASKS, UPGRADE_COST, canUpgrade, cardLook, statusName, nextDailyIndex, type ActionResult, type Player } from "@/lib/game";
import { dailyFn, initPlayer, leaderboardFn, profileFn, publicProfileFn, redeemCodeFn, skinFn, taskFn, upgradeFn } from "@/lib/game.functions";
import { SkinsModal, ProfileModal, PublicProfileModal, ReferralBlock } from "@/components/Extras";

const boardQuery = queryOptions({ queryKey: ["leaderboard"], queryFn: () => leaderboardFn() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VaultX — карта участника и рейтинг" },
      { name: "description", content: "Карта участника VaultX: XP, уровни, задания и топ турнира." },
      { property: "og:title", content: "VaultX — карта участника" },
      { property: "og:description", content: "Собирай XP, прокачивай карту и поднимайся в топ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(boardQuery),
  component: Index,
});

type TgUser = { tg_id: number; username: string; first_name?: string };
type TgApp = {
  ready: () => void;
  expand: () => void;
  openTelegramLink?: (url: string) => void;
  initDataUnsafe?: { start_param?: string; user?: { id: number; username?: string; first_name?: string } };
};

function tgApp(): TgApp | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TgApp } }).Telegram?.WebApp;
}

function getTgUser(): TgUser | null {
  const app = tgApp();
  app?.ready(); app?.expand();
  const u = app?.initDataUnsafe?.user;
  if (!u) return null;
  return { tg_id: u.id, username: u.username || u.first_name || `id${u.id}`, ...(u.first_name ? { first_name: u.first_name } : {}) };
}

type Modal = null | "code" | "daily" | "tasks" | "profile" | "skins";
const BOT_LINK = "https://t.me/VaultX_ru_bot?startapp=ref_";

function Index() {
  const qc = useQueryClient();
  const { data: board = [] } = useQuery(boardQuery);
  const [me, setMe] = useState<TgUser | null>(null);
  const [noTg, setNoTg] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const pub = useServerFn(publicProfileFn);
  const [player, setPlayer] = useState<Player | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const init = useServerFn(initPlayer);
  const redeem = useServerFn(redeemCodeFn);
  const upgrade = useServerFn(upgradeFn);
  const daily = useServerFn(dailyFn);
  const task = useServerFn(taskFn);
  const skin = useServerFn(skinFn);
  const profile = useServerFn(profileFn);

  useEffect(() => {
    // Telegram script loads async; wait for it briefly instead of blocking the first paint.
    let tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      if (!tgApp() && tries++ < 40) { timer = setTimeout(start, 50); return; }
      boot();
    };
    start();
    return () => clearTimeout(timer);
  }, []);

  const boot = () => {
    const u = getTgUser();
    if (!u) { setNoTg(true); return; }
    setMe(u);
    init({ data: { ...u, ...(tgApp()?.initDataUnsafe?.start_param ? { ref: tgApp()!.initDataUnsafe!.start_param! } : {}) } }).then((p) => { setPlayer(p); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); });
  };

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toast]);

  const handle = (r: ActionResult) => {
    setToast({ ok: r.ok, text: r.message });
    if (r.ok) { setPlayer(r.player); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); }
    return r.ok;
  };

  const ready = player ? canUpgrade(player) : false;

  if (noTg) {
    return (
      <main className="grid min-h-screen place-items-center px-6 text-center">
        <div className="glass max-w-sm rounded-3xl p-6">
          <p className="font-display text-xl font-bold text-gold">VAULTX</p>
          <p className="mt-3 text-sm text-muted-foreground">Откройте приложение внутри Telegram, чтобы получить свою карту участника.</p>
        </div>
      </main>
    );
  }

  if (!me || !player) {
    return <main className="grid min-h-screen place-items-center"><p className="font-display text-gold animate-pulse">VAULTX</p></main>;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-4 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <span className="font-display text-sm font-bold tracking-[0.3em] text-gold">VAULTX</span>
        <button onClick={() => setModal("profile")} className="glass rounded-full px-4 py-1.5 text-xs font-bold transition hover:ring-1 hover:ring-primary active:scale-95">Профиль</button>
      </header>
      <VaultCard username={player.username} cardNo={player.card_no} level={player.level} look={cardLook(player)} />

      <div className="-mt-1 flex flex-col items-center gap-3 anim-rise [animation-delay:.05s]">
        <p className="text-xs tracking-wide text-muted-foreground">
          {player.level >= MAX_LEVEL ? `Максимальный уровень LVL ${MAX_LEVEL}` : `До LVL ${player.level + 1}: ${UPGRADE_COST[player.level]} XP`}
        </p>
        <button
          disabled={!ready}
          onClick={() => upgrade({ data: me }).then(handle)}
          className={`w-full rounded-2xl py-3.5 font-display text-base font-bold tracking-wide transition active:scale-[.98] ${ready ? "bg-gold text-primary-foreground anim-pulse-gold" : "cursor-not-allowed border border-border bg-secondary/60 text-muted-foreground/70"}`}
        >
          Прокачать
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 anim-rise [animation-delay:.1s]">
        <Stat label="Очки" value={`${player.xp} XP`} />
        <Stat label="Лига" value={statusName(player)} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 anim-rise [animation-delay:.2s]">
        <ActionBtn onClick={() => setModal("code")}>Ввести код</ActionBtn>
        <ActionBtn onClick={() => setModal("daily")}>Ежедневная награда</ActionBtn>
        <ActionBtn onClick={() => setModal("tasks")}>Задания</ActionBtn>
        <ActionBtn onClick={() => setModal("skins")}>Скины</ActionBtn>
        <button onClick={() => setModal("tasks")} className="col-span-2 rounded-2xl border border-primary/60 bg-accent py-3 text-sm font-bold text-gold transition active:scale-[.98]">Пригласить друга</button>
      </div>

      <section className="glass rounded-3xl p-4 anim-rise [animation-delay:.3s]">
        <h2 className="mb-3 font-display text-base font-semibold text-gold">Топ участников турнира</h2>
        <ol className="flex flex-col gap-1.5">
          {board.map((r, i) => {
            const mine = r.tg_id === me.tg_id;
            const crown = ["text-gold", "text-silver", "text-bronze"][i];
            const sel = selected === r.tg_id;
            return (
              <li key={r.tg_id} onClick={() => setSelected(sel ? null : r.tg_id)}
                className={`grid cursor-pointer grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-3 py-2 transition-shadow duration-300 ${sel ? "bg-accent shadow-[0_0_0_1px_oklch(0.85_0.14_88),0_0_18px_-2px_oklch(0.85_0.14_88/60%)]" : mine ? "bg-accent ring-1 ring-primary" : "bg-secondary/50"}`}>
                <span className={`font-display text-sm font-bold ${crown ?? "text-muted-foreground"}`}>{i + 1}</span>
                <span className="min-w-0 truncate text-sm font-semibold">@{r.username}{mine && <span className="ml-1 text-xs text-primary">(вы)</span>}</span>
                <span className="flex items-center gap-2 text-sm">
                  <span className="rounded-full border border-primary/40 px-2 py-0.5 font-display text-[10px] font-bold text-gold">LVL {r.level}</span>
                  <span className="tabular-nums"><b>{r.xp}</b> XP</span>
                  <span className={`overflow-hidden transition-all duration-300 ${sel ? "max-w-24 opacity-100" : "max-w-0 opacity-0"}`}>
                    <button tabIndex={sel ? 0 : -1} onClick={(e) => { e.stopPropagation(); setViewing(r.tg_id); }}
                      className="rounded-lg bg-gold px-2.5 py-1 text-xs font-bold text-primary-foreground">Профиль</button>
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {modal === "code" && <CodeModal onClose={() => setModal(null)} onSubmit={(code) => redeem({ data: { ...me, code } }).then(handle)} />}
      {viewing !== null && <PublicProfileModal load={() => pub({ data: { tg_id: viewing } })} onClose={() => setViewing(null)} />}
      {modal === "daily" && <DailyModal player={player} onClose={() => setModal(null)} onDaily={() => daily({ data: me }).then(handle)} />}
      {modal === "profile" && <ProfileModal player={player} loadRank={() => profile({ data: me }).then((r) => r.rank)} onClose={() => setModal(null)} />}
      {modal === "skins" && <SkinsModal player={player} onClose={() => setModal(null)} onPick={(kind, id) => skin({ data: { ...me, kind, id } }).then(handle)} />}
      {modal === "tasks" && (
        <TasksModal player={player} link={BOT_LINK + me.tg_id} onClose={() => setModal(null)}
          onOpen={(url) => { const app = tgApp(); if (app?.openTelegramLink) app.openTelegramLink(url); else window.open(url, "_blank", "noopener"); }}
          onCheck={(id) => task({ data: { ...me, task: id } }).then(handle)} />
      )}

      {toast && (
        <div role="status" className={`fixed left-1/2 top-4 z-50 w-[90%] max-w-sm -translate-x-1/2 rounded-2xl px-4 py-3 text-center text-sm font-semibold shadow-[var(--shadow-gold)] anim-rise ${toast.ok ? "bg-gold text-primary-foreground" : "glass text-destructive"}`}>
          {toast.text}
        </div>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-lg font-semibold text-gold">{value}</p>
    </div>
  );
}

function ActionBtn({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="glass flex min-h-16 items-center justify-center rounded-2xl px-2 py-3 text-center text-xs font-bold leading-tight transition hover:ring-1 hover:ring-primary active:scale-95">
      {children}
    </button>
  );
}

function CodeModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (c: string) => Promise<boolean> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Ввести код" onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); setBusy(true); onSubmit(code).then((ok) => { setBusy(false); if (ok) onClose(); }); }}>
        <input autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="Например, START100" aria-label="Промокод"
          className="rounded-xl border border-input bg-secondary px-4 py-3 font-display uppercase tracking-widest outline-hidden focus:ring-2 focus:ring-ring" />
        <button disabled={!code.trim() || busy} className={goldBtn}>Активировать</button>
      </form>
    </Sheet>
  );
}

function DailyModal({ player, onClose, onDaily }: { player: Player; onClose: () => void; onDaily: () => Promise<boolean> }) {
  const now = Date.now();
  const waiting = player.last_daily ? new Date(player.last_daily).getTime() + DAY_MS - now : 0;
  const next = nextDailyIndex(player, now);
  const doneCount = waiting > 0 ? player.daily_streak : next;
  return (
    <Sheet title="Ежедневная награда" onClose={onClose}>
      <div className="mb-4 flex flex-col gap-2">
        {DAILY_REWARDS.map((r, i) => {
          const done = i < doneCount;
          const current = waiting <= 0 && i === next;
          return (
            <div key={i} data-testid={`day-${i + 1}`} className={`relative grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-xl px-4 py-3 ${current ? "border border-primary bg-accent text-foreground anim-glow-ring" : "border border-border/40 bg-secondary/30 text-muted-foreground/50"}`}>
              {current && <div className="anim-holo pointer-events-none absolute inset-y-0 left-0 w-1/3 [background:linear-gradient(90deg,transparent,oklch(1_0_0/18%),transparent)]" />}
              <span className="text-xs font-semibold">День {i + 1}</span>
              <span className={`font-display text-sm font-bold ${current ? "text-gold" : ""}`}>{r} XP</span>
              <span className="text-[10px] uppercase tracking-wider">{done ? "Получено" : current ? "Доступно" : "Скоро"}</span>
            </div>
          );
        })}
      </div>
      <button className={`${goldBtn} w-full`} disabled={waiting > 0} onClick={() => void onDaily()}>
        {waiting > 0 ? `Следующая награда через ${Math.ceil(waiting / 3600000)} ч` : `Забрать ${DAILY_REWARDS[next]} XP`}
      </button>
    </Sheet>
  );
}

function TasksModal({ player, link, onClose, onOpen, onCheck }: { player: Player; link: string; onClose: () => void; onOpen: (url: string) => void; onCheck: (id: string) => Promise<boolean> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const list = [...TASKS].sort((a, b) => a.reward - b.reward);
  return (
    <Sheet title="Задания" onClose={onClose}>
      <ReferralBlock player={player} link={link} onOpen={onOpen} />
      <h4 className="mb-2 mt-5 text-sm font-bold">Задания</h4>
      <div className="flex flex-col gap-2 overflow-y-auto">
        {list.map((t) => {
          const done = player.tasks_done.includes(t.id);
          return (
            <div key={t.id} className="rounded-xl border border-border bg-secondary/60 p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <p className="min-w-0 truncate text-sm font-semibold">{t.title}</p>
                <span className="font-display text-sm font-bold text-gold">+{t.reward} XP</span>
              </div>
              {done ? <p className="mt-2 text-sm font-semibold text-success">Выполнено</p> : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button className="rounded-xl border border-primary/50 px-4 py-2 text-sm font-bold text-gold transition active:scale-95" onClick={() => onOpen(t.url)}>Канал</button>
                  <button className={goldBtn} disabled={busy === t.id} onClick={() => { setBusy(t.id); void onCheck(t.id).finally(() => setBusy(null)); }}>
                    {busy === t.id ? "Проверка…" : "Проверить"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
