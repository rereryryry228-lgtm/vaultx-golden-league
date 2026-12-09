import { useState } from "react";
import { Sheet, goldBtn } from "@/components/Sheet";
import { ReferralBlock } from "@/components/Extras";
import { DAILY_REWARDS, DAY_MS, TASKS, nextDailyIndex, type Player } from "@/lib/game";

export function CodeModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (c: string) => Promise<boolean> }) {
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

export function DailyModal({ player, onClose, onDaily }: { player: Player; onClose: () => void; onDaily: () => Promise<boolean> }) {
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

export function TasksModal({ player, link, onClose, onOpen, onCheck }: { player: Player; link: string; onClose: () => void; onOpen: (url: string) => void; onCheck: (id: string) => Promise<boolean> }) {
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
