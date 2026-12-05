export const PROMO_CODES: Record<string, number> = {
  START100: 300,
  VAULT200: 250,
  GOLD500: 500,
  WIN777: 400,
  VIP2026: 350,
  MEGA5000: 5000,
  ULTRA5000: 5000,
};
export const DAILY_REWARDS = [50, 100, 200, 350, 500];
export const CHANNEL = "rrrtt232323";
export const TASKS = [
  { id: "sub_vaultx", title: "Подписаться на канал VaultX", reward: 200, url: `https://t.me/${CHANNEL}`, chat: `@${CHANNEL}` },
] as const;
/** Cost to go from key level to key+1. */
export const UPGRADE_COST: Record<number, number> = { 1: 300, 2: 1000, 3: 1500, 4: 2500 };
export const MAX_LEVEL = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const LEAGUES = ["Бронза", "Серебро", "Золото", "Алмаз", "Элита"];
export const leagueName = (level: number) => LEAGUES[Math.min(Math.max(level, 1), MAX_LEVEL) - 1]!;

export type Player = {
  tg_id: number;
  username: string;
  card_no: number;
  xp: number;
  level: number;
  used_codes: string[];
  tasks_done: string[];
  daily_streak: number;
  last_daily: string | null;
};

export type ActionResult =
  | { ok: true; player: Player; message: string }
  | { ok: false; message: string };

export function canUpgrade(p: Pick<Player, "xp" | "level">): boolean {
  const cost = UPGRADE_COST[p.level];
  return cost !== undefined && p.xp >= cost;
}

export function redeemCode(p: Player, raw: string): ActionResult {
  const code = raw.trim().toUpperCase();
  const reward = PROMO_CODES[code];
  if (reward === undefined) return { ok: false, message: "Неверный код" };
  if (p.used_codes.includes(code)) return { ok: false, message: "Этот код уже использован" };
  return {
    ok: true,
    player: { ...p, xp: p.xp + reward, used_codes: [...p.used_codes, code] },
    message: `Код ${code} активирован: +${reward} XP`,
  };
}

export function upgradeCard(p: Player): ActionResult {
  const cost = UPGRADE_COST[p.level];
  if (cost === undefined) return { ok: false, message: "Карта уже максимального уровня" };
  if (p.xp < cost) return { ok: false, message: `Не хватает ${cost - p.xp} XP до LVL ${p.level + 1}` };
  return {
    ok: true,
    player: { ...p, xp: p.xp - cost, level: p.level + 1 },
    message: `Карта прокачана до LVL ${p.level + 1}`,
  };
}

/** Index (0-4) of the day that would be claimed now; streak resets after 48h without claiming. */
export function nextDailyIndex(p: Player, now: number): number {
  if (!p.last_daily) return 0;
  if (now - new Date(p.last_daily).getTime() > 2 * DAY_MS) return 0;
  return p.daily_streak % 5;
}

export function claimDaily(p: Player, now: number): ActionResult {
  if (p.last_daily && now - new Date(p.last_daily).getTime() < DAY_MS)
    return { ok: false, message: "Награда уже получена, возвращайтесь позже" };
  const idx = nextDailyIndex(p, now);
  const reward = DAILY_REWARDS[idx] ?? 0;
  return {
    ok: true,
    player: { ...p, xp: p.xp + reward, daily_streak: idx + 1, last_daily: new Date(now).toISOString() },
    message: `День ${idx + 1}: +${reward} XP`,
  };
}

/** Called only after the server confirmed the subscription. */
export function claimTask(p: Player, taskId: string): ActionResult {
  const task = TASKS.find((t) => t.id === taskId);
  if (!task) return { ok: false, message: "Задание не найдено" };
  if (p.tasks_done.includes(taskId)) return { ok: false, message: "Задание уже выполнено" };
  return {
    ok: true,
    player: { ...p, xp: p.xp + task.reward, tasks_done: [...p.tasks_done, taskId] },
    message: `${task.title}: +${task.reward} XP`,
  };
}

export const SUBSCRIBED = ["member", "administrator", "creator"];

/** Level first, then XP. */
export function sortLeaderboard<T extends { xp: number; level: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.level - a.level || b.xp - a.xp);
}
