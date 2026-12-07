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
  friends_count: number;
  ref_rewards: string[];
  total_earned_xp: number;
  active_card_skin: string | null;
  active_status_skin: string | null;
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

// ---------- Referrals ----------
export const REF_MILESTONES = [
  { friends: 1, label: "+200 XP", xp: 200 },
  { friends: 3, label: "Скин карты «Леденец»", xp: 0 },
  { friends: 5, label: "+200 XP", xp: 200 },
  { friends: 10, label: "Статус «Новогодний» и карта «Ёлочная»", xp: 0 },
] as const;

export const parseRef = (startParam: string | undefined, selfId: number): number | null => {
  const m = /^ref_(\d+)$/.exec(startParam ?? "");
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isSafeInteger(id) && id !== selfId ? id : null;
};

/** Inviter state after one more friend becomes active: XP milestones paid once. */
export function addFriend(p: Player): Player {
  const friends = p.friends_count + 1;
  let xp = p.xp, total = p.total_earned_xp;
  const got = [...p.ref_rewards];
  for (const m of REF_MILESTONES) {
    const key = `f${m.friends}`;
    if (friends >= m.friends && !got.includes(key)) {
      got.push(key);
      xp += m.xp; total += m.xp;
    }
  }
  return { ...p, friends_count: friends, xp, total_earned_xp: total, ref_rewards: got };
}

/** Everything gained (not spent) goes to the all-time counter. */
export const withEarned = (before: Player, after: Player): Player => ({
  ...after,
  total_earned_xp: before.total_earned_xp + Math.max(0, after.xp - before.xp),
});

// ---------- Skins (visual only) ----------
export type CardSkin = { id: string; name: string; look: number | "candy" | "pine"; need: string; unlocked: (p: Pick<Player, "level" | "friends_count">) => boolean };
export const CARD_SKINS: CardSkin[] = [
  ...LEAGUES.map((n, i) => ({ id: `lvl${i + 1}`, name: `${n} · LVL ${i + 1}`, look: i + 1, need: `Откроется на LVL ${i + 1}`, unlocked: (p: Pick<Player, "level">) => p.level >= i + 1 })),
  { id: "candy", name: "Леденец", look: "candy", need: "Пригласите 3 друзей", unlocked: (p) => p.friends_count >= 3 },
  { id: "pine", name: "Ёлочная", look: "pine", need: "Пригласите 10 друзей", unlocked: (p) => p.friends_count >= 10 },
];
export const STATUS_SKINS = [
  ...LEAGUES.map((n, i) => ({ id: `lvl${i + 1}`, name: n, need: `Откроется на LVL ${i + 1}`, unlocked: (p: Pick<Player, "level" | "friends_count">) => p.level >= i + 1 })),
  { id: "newyear", name: "Новогодний", need: "Пригласите 10 друзей", unlocked: (p: Pick<Player, "level" | "friends_count">) => p.friends_count >= 10 },
];

/** Card look shown: chosen skin if still unlocked, else the real level. */
export function cardLook(p: Pick<Player, "level" | "friends_count" | "active_card_skin">): CardSkin["look"] {
  const s = CARD_SKINS.find((x) => x.id === p.active_card_skin);
  return s && s.unlocked(p) ? s.look : p.level;
}
export function statusName(p: Pick<Player, "level" | "friends_count" | "active_status_skin">): string {
  const s = STATUS_SKINS.find((x) => x.id === p.active_status_skin);
  return s && s.unlocked(p) ? s.name : leagueName(p.level);
}

export function setSkin(p: Player, kind: "card" | "status", id: string): ActionResult {
  const list = kind === "card" ? CARD_SKINS : STATUS_SKINS;
  const s = list.find((x) => x.id === id);
  if (!s) return { ok: false, message: "Скин не найден" };
  if (!s.unlocked(p)) return { ok: false, message: s.need };
  return {
    ok: true,
    player: kind === "card" ? { ...p, active_card_skin: id } : { ...p, active_status_skin: id },
    message: `Выбрано: ${s.name}`,
  };
}

export function achievements(p: Pick<Player, "level" | "friends_count">): string[] {
  return [
    ...LEAGUES.slice(0, p.level).map((n, i) => `Карта ${n} · LVL ${i + 1}`),
    ...(p.friends_count >= 3 ? ["Скин карты «Леденец»"] : []),
    ...(p.friends_count >= 10 ? ["Скин карты «Ёлочная»", "Статус «Новогодний»"] : []),
  ];
}
