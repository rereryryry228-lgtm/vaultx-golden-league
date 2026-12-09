import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { getTgUser, readCachedPlayer, retrying, tgApp, waitForTelegram, writeCachedPlayer, type TgUser } from "@/lib/boot";
import { VaultCard } from "@/components/VaultCard";
import { MAX_LEVEL, UPGRADE_COST, canUpgrade, cardLook, statusName, type ActionResult, type Player } from "@/lib/game";
import { dailyFn, initPlayer, leaderboardFn, profileFn, publicProfileFn, redeemCodeFn, skinFn, taskFn, upgradeFn } from "@/lib/game.functions";

// Secondary windows load only when opened, keeping the first download small.
const SkinsModal = lazy(() => import("@/components/Extras").then((m) => ({ default: m.SkinsModal })));
const ProfileModal = lazy(() => import("@/components/Extras").then((m) => ({ default: m.ProfileModal })));
const PublicProfileModal = lazy(() => import("@/components/Extras").then((m) => ({ default: m.PublicProfileModal })));
const CodeModal = lazy(() => import("@/components/Modals").then((m) => ({ default: m.CodeModal })));
const DailyModal = lazy(() => import("@/components/Modals").then((m) => ({ default: m.DailyModal })));
const TasksModal = lazy(() => import("@/components/Modals").then((m) => ({ default: m.TasksModal })));

const boardQuery = queryOptions({ queryKey: ["leaderboard"], queryFn: () => retrying(() => leaderboardFn()), staleTime: 30_000 });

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
  component: Index,
});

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
  const [synced, setSynced] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const init = useServerFn(initPlayer);
  const redeem = useServerFn(redeemCodeFn);
  const upgrade = useServerFn(upgradeFn);
  const daily = useServerFn(dailyFn);
  const task = useServerFn(taskFn);
  const skin = useServerFn(skinFn);
  const profile = useServerFn(profileFn);

  useEffect(() => {
    // Never block the screen on telegram.org or the database: draw from URL params / cache, sync in background.
    let alive = true;
    void waitForTelegram(1000).then(() => {
      if (!alive) return;
      const u = getTgUser();
      if (!u) { setNoTg(true); return; }
      setMe(u);
      const cached = readCachedPlayer(u.tg_id);
      if (cached) setPlayer(cached);
      const ref = tgApp()?.initDataUnsafe?.start_param ?? u.start_param;
      void retrying(() => init({ data: { tg_id: u.tg_id, username: u.username, ...(u.first_name ? { first_name: u.first_name } : {}), ...(ref ? { ref } : {}) } }))
        .then((p) => { if (!alive) return; setPlayer(p); setSynced(true); writeCachedPlayer(p); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); })
        .catch(() => { if (alive) setToast({ ok: false, text: "Нет связи с сервером. Попробуйте позже" }); });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toast]);

  const handle = (r: ActionResult) => {
    setToast({ ok: r.ok, text: r.message });
    if (r.ok) { setPlayer(r.player); writeCachedPlayer(r.player); void qc.invalidateQueries({ queryKey: ["leaderboard"] }); }
    return r.ok;
  };

  const ready = synced && player ? canUpgrade(player) : false;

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

  if (!me) {
    return <main className="grid min-h-screen place-items-center"><p className="font-display text-gold">VAULTX</p></main>;
  }
  // First launch without cache: draw a starter card at once, the server fills in the number.
  const view: Player = player ?? { tg_id: me.tg_id, username: me.username, card_no: 0, xp: 0, level: 1, used_codes: [], tasks_done: [], daily_streak: 0, last_daily: null, friends_count: 0, ref_rewards: [], total_earned_xp: 0, active_card_skin: null, active_status_skin: null } as unknown as Player;
  const open = (m: Modal) => { if (synced) setModal(m); else setToast({ ok: false, text: "Синхронизация с сервером..." }); };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-5 px-4 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <span className="font-display text-sm font-bold tracking-[0.3em] text-gold">VAULTX</span>
        <button onClick={() => open("profile")} className="glass rounded-full px-4 py-1.5 text-xs font-bold transition hover:ring-1 hover:ring-primary active:scale-95">Профиль</button>
      </header>
      <VaultCard username={view.username} cardNo={view.card_no} level={view.level} look={cardLook(view)} />

      <div className="-mt-1 flex flex-col items-center gap-3 anim-rise [animation-delay:.05s]">
        <p className="text-xs tracking-wide text-muted-foreground">
          {view.level >= MAX_LEVEL ? `Максимальный уровень LVL ${MAX_LEVEL}` : `До LVL ${view.level + 1}: ${UPGRADE_COST[view.level]} XP`}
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
        <Stat label="Очки" value={`${view.xp} XP`} />
        <Stat label="Лига" value={statusName(view)} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 anim-rise [animation-delay:.2s]">
        <ActionBtn onClick={() => open("code")}>Ввести код</ActionBtn>
        <ActionBtn onClick={() => open("daily")}>Ежедневная награда</ActionBtn>
        <ActionBtn onClick={() => open("tasks")}>Задания</ActionBtn>
        <ActionBtn onClick={() => open("skins")}>Скины</ActionBtn>
        <button onClick={() => open("tasks")} className="col-span-2 rounded-2xl border border-primary/60 bg-accent py-3 text-sm font-bold text-gold transition active:scale-[.98]">Пригласить друга</button>
      </div>

      <section className="glass rounded-3xl p-4 anim-rise [animation-delay:.3s]">
        <h2 className="mb-3 font-display text-base font-semibold text-gold">Топ участников турнира</h2>
        <ol className="flex flex-col gap-1.5">
          {board.length === 0 ? <li className="py-2 text-center text-xs text-muted-foreground">Загрузка рейтинга...</li> : board.map((r, i) => {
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

      <Suspense fallback={null}>
      {modal === "code" && <CodeModal onClose={() => setModal(null)} onSubmit={(code) => redeem({ data: { ...me, code } }).then(handle)} />}
      {viewing !== null && <PublicProfileModal load={() => pub({ data: { tg_id: viewing } })} onClose={() => setViewing(null)} />}
      {modal === "daily" && <DailyModal player={view} onClose={() => setModal(null)} onDaily={() => daily({ data: me }).then(handle)} />}
      {modal === "profile" && <ProfileModal player={view} loadRank={() => profile({ data: me }).then((r) => r.rank)} onClose={() => setModal(null)} />}
      {modal === "skins" && <SkinsModal player={view} onClose={() => setModal(null)} onPick={(kind, id) => skin({ data: { ...me, kind, id } }).then(handle)} />}
      {modal === "tasks" && (
        <TasksModal player={view} link={BOT_LINK + me.tg_id} onClose={() => setModal(null)}
          onOpen={(url) => { const app = tgApp(); if (app?.openTelegramLink) app.openTelegramLink(url); else window.open(url, "_blank", "noopener"); }}
          onCheck={(id) => task({ data: { ...me, task: id } }).then(handle)} />
      )}

      </Suspense>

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

