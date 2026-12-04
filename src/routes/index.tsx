import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { VaultCard } from "@/components/VaultCard";
import { DAILY_REWARDS, DAY_MS, TASKS, UPGRADE_COST, leagueName, nextDailyIndex, type ActionResult, type Player } from "@/lib/game";
import { dailyFn, initPlayer, leaderboardFn, redeemCodeFn, taskFn, upgradeFn } from "@/lib/game.functions";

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

function getTgUser(): TgUser {
  const w = window as unknown as { Telegram?: { WebApp?: { ready: () => void; expand: () => void; initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string } } } } };
  const app = w.Telegram?.WebApp;
  app?.ready(); app?.expand();
  const u = app?.initDataUnsafe?.user;
  if (u) return { tg_id: u.id, username: u.username ?? u.first_name ?? `id${u.id}`, ...(u.first_name ? { first_name: u.first_name } : {}) };
  return { tg_id: 1001, username: "TestPlayer", first_name: "Test" };
}

type Modal = null | "code" | "tasks" | "rules";

function Index() {
  const qc = useQueryClient();
  const { data: board = [] } = useQuery(boardQuery);
  const [me, setMe] = useState<TgUser | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const init = useServerFn(initPlayer);
  const redeem = useServerFn(redeemCodeFn);
  const upgrade = useServerFn(upgradeFn);
  const daily = useServerFn(dailyFn);
  const task = useServerFn(taskFn);

  useEffect(() => {
    const u = getTgUser();
    setMe(u);
    init({ data: u }).then((p) => { setPlayer(p); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); });
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toast]);

  const handle = (r: ActionResult) => {
    setToast({ ok: r.ok, text: r.message });
    if (r.ok) { setPlayer(r.player); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); }
    return r.ok;
  };

  if (!me || !player) {
    return <main className="grid min-h-screen place-items-center"><p className="font-display text-gold animate-pulse">VAULTX</p></main>;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-4 pb-10 pt-6">
      <VaultCard username={player.username} cardNo={player.card_no} level={player.level} />

      <div className="grid grid-cols-2 gap-3 anim-rise [animation-delay:.1s]">
        <Stat label="Очки" value={`${player.xp} XP`} />
        <Stat label="Лига" value={leagueName(player.level)} />
      </div>

      <div className="grid grid-cols-2 gap-3 anim-rise [animation-delay:.2s]">
        <ActionBtn icon="🔑" onClick={() => setModal("code")}>Ввести код</ActionBtn>
        <ActionBtn icon="⚡" onClick={() => upgrade({ data: me }).then(handle)}>
          Прокачать карту
          <span className="block text-[11px] font-normal text-muted-foreground">
            {UPGRADE_COST[player.level] ? `${UPGRADE_COST[player.level]} XP → LVL ${player.level + 1}` : "Максимум"}
          </span>
        </ActionBtn>
        <ActionBtn icon="🎯" onClick={() => setModal("tasks")}>Задания (+XP)</ActionBtn>
        <ActionBtn icon="🏆" onClick={() => setModal("rules")}>Призы и Правила</ActionBtn>
      </div>

      <section className="glass rounded-3xl p-4 anim-rise [animation-delay:.3s]">
        <h2 className="mb-3 font-display text-base font-semibold text-gold">Топ участников турнира</h2>
        <ol className="flex flex-col gap-1.5">
          {board.map((r, i) => {
            const mine = r.tg_id === me.tg_id;
            const crown = ["text-gold", "text-silver", "text-bronze"][i];
            return (
              <li key={r.tg_id} className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-3 py-2 ${mine ? "bg-accent ring-1 ring-primary" : "bg-secondary/50"}`}>
                <span className={`font-display text-sm font-bold ${crown ?? "text-muted-foreground"}`}>{crown ? "♛" : i + 1}</span>
                <span className="min-w-0 truncate text-sm font-semibold">@{r.username}{mine && <span className="ml-1 text-xs text-primary">(вы)</span>}</span>
                <span className="text-right text-sm"><b>{r.xp}</b> XP <span className="ml-1 text-xs text-muted-foreground">LVL {r.level}</span></span>
              </li>
            );
          })}
        </ol>
      </section>

      {modal === "code" && <CodeModal onClose={() => setModal(null)} onSubmit={(code) => redeem({ data: { ...me, code } }).then(handle)} />}
      {modal === "tasks" && (
        <TasksModal player={player} onClose={() => setModal(null)}
          onDaily={() => daily({ data: me }).then(handle)}
          onTask={(id) => task({ data: { ...me, task: id } }).then(handle)} />
      )}
      {modal === "rules" && <RulesModal onClose={() => setModal(null)} />}

      {toast && (
        <div role="status" className={`fixed left-1/2 top-4 z-50 w-[90%] max-w-sm -translate-x-1/2 rounded-2xl px-4 py-3 text-center text-sm font-semibold shadow-[var(--shadow-gold)] anim-rise ${toast.ok ? "bg-gold text-primary-foreground" : "glass text-destructive"}`}>
          {toast.ok ? "✨ " : ""}{toast.text}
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

function ActionBtn({ icon, children, onClick }: { icon: string; children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="glass rounded-2xl p-4 text-left text-sm font-bold transition hover:ring-1 hover:ring-primary active:scale-95">
      <span className="mb-1 block text-xl">{icon}</span>{children}
    </button>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-background/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="anim-rise max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-popover p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-gold">{title}</h3>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-full px-3 py-1 text-muted-foreground hover:bg-secondary">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const goldBtn = "rounded-xl bg-gold px-4 py-2 text-sm font-bold text-primary-foreground transition active:scale-95 disabled:opacity-40";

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

function TasksModal({ player, onClose, onDaily, onTask }: { player: Player; onClose: () => void; onDaily: () => void; onTask: (id: string) => void }) {
  const now = Date.now();
  const waiting = player.last_daily ? new Date(player.last_daily).getTime() + DAY_MS - now : 0;
  const next = nextDailyIndex(player, now);
  const doneCount = waiting > 0 ? player.daily_streak : next;
  const [timers, setTimers] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!Object.values(timers).some((v) => v > 0)) return;
    const t = setInterval(() => setTimers((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.max(0, v - 1)]))), 1000);
    return () => clearInterval(t);
  }, [timers]);

  return (
    <Sheet title="Задания" onClose={onClose}>
      <h4 className="mb-2 text-sm font-bold">Ежедневный бонус · стрик 5 дней</h4>
      <div className="mb-3 grid grid-cols-5 gap-1.5">
        {DAILY_REWARDS.map((r, i) => {
          const done = i < doneCount;
          const current = waiting <= 0 && i === next;
          return (
            <div key={i} className={`rounded-xl p-2 text-center ${current ? "bg-gold text-primary-foreground" : done ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground"}`}>
              <p className="text-[10px]">День {i + 1}</p>
              <p className="text-xs font-bold">{done ? "✅" : `+${r}`}</p>
            </div>
          );
        })}
      </div>
      <button className={`${goldBtn} w-full`} disabled={waiting > 0} onClick={onDaily}>
        {waiting > 0 ? `Следующий бонус через ${Math.ceil(waiting / 3600000)} ч` : `Забрать +${DAILY_REWARDS[next]} XP`}
      </button>

      <h4 className="mb-2 mt-5 text-sm font-bold">Каналы партнёров</h4>
      <div className="flex flex-col gap-2">
        {TASKS.map((t) => {
          const done = player.tasks_done.includes(t.id);
          const left = timers[t.id];
          return (
            <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-secondary p-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{t.title}</p><p className="text-xs text-primary">+{t.reward} XP</p></div>
              {done ? <span className="text-sm font-semibold text-success">Выполнено ✅</span>
                : left === undefined ? (
                  <a href={t.url} target="_blank" rel="noreferrer" className={goldBtn} onClick={() => setTimers((s) => ({ ...s, [t.id]: 5 }))}>Перейти</a>
                ) : left > 0 ? <span className="text-sm text-muted-foreground">Проверка… {left}с</span>
                : <button className={goldBtn} onClick={() => onTask(t.id)}>Забрать XP</button>}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Призы и Правила" onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="grid gap-2">
          {[["🥇 1 место", "Главный приз турнира"], ["🥈 2 место", "Серебряный приз"], ["🥉 3 место", "Бронзовый приз"]].map(([a, b]) => (
            <div key={a} className="glass flex justify-between rounded-xl px-3 py-2"><b>{a}</b><span className="text-muted-foreground">{b}</span></div>
          ))}
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>Победа определяется по количеству очков XP.</li>
          <li>При равных XP выше стоит игрок с более высоким уровнем карты (LVL).</li>
          <li>Каждый промокод можно активировать только один раз.</li>
          <li>Прокачка карты списывает XP: LVL 2 — 300 XP, LVL 3 — 1000 XP.</li>
        </ul>
      </div>
    </Sheet>
  );
}
