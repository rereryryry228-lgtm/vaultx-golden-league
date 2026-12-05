import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as G from "./game";

const user = z.object({
  tg_id: z.number().int(),
  username: z.string().min(1).max(64),
  first_name: z.string().max(64).optional(),
});
type U = z.infer<typeof user>;
const COLS = "tg_id,username,card_no,xp,level,used_codes,tasks_done,daily_streak,last_daily";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadOrCreate(u: U): Promise<G.Player> {
  const s = await db();
  const { data } = await s.from("players").select(COLS).eq("tg_id", u.tg_id).maybeSingle();
  if (data) return data as G.Player;
  const { data: created, error } = await s
    .from("players")
    .insert({ tg_id: u.tg_id, username: u.username, first_name: u.first_name ?? null })
    .select(COLS)
    .single();
  if (error || !created) {
    const { data: again } = await s.from("players").select(COLS).eq("tg_id", u.tg_id).single();
    if (again) return again as G.Player;
    throw new Error("Не удалось создать игрока");
  }
  return created as G.Player;
}

async function apply(u: U, fn: (p: G.Player) => G.ActionResult): Promise<G.ActionResult> {
  const p = await loadOrCreate(u);
  const r = fn(p);
  if (!r.ok) return r;
  const s = await db();
  const { error } = await s
    .from("players")
    .update({
      xp: r.player.xp,
      level: r.player.level,
      used_codes: r.player.used_codes,
      tasks_done: r.player.tasks_done,
      daily_streak: r.player.daily_streak,
      last_daily: r.player.last_daily,
    })
    .eq("tg_id", u.tg_id)
    .eq("xp", p.xp); // optimistic lock against double submits
  if (error) return { ok: false, message: "Ошибка сохранения" };
  return r;
}

export const initPlayer = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => loadOrCreate(data));

export const redeemCodeFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ code: z.string().max(32) }).parse(d))
  .handler(async ({ data }) => apply(data, (p) => G.redeemCode(p, data.code)));

export const upgradeFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => apply(data, G.upgradeCard));

export const dailyFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => apply(data, (p) => G.claimDaily(p, Date.now())));

export const taskFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ task: z.string().max(32) }).parse(d))
  .handler(async ({ data }): Promise<G.ActionResult> => {
    const t = G.TASKS.find((x) => x.id === data.task);
    if (!t) return { ok: false, message: "Задание не найдено" };
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return { ok: false, message: "Проверка подписки пока не настроена" };
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getChatMember?chat_id=${encodeURIComponent(t.chat)}&user_id=${data.tg_id}`,
    );
    const body = (await res.json().catch(() => null)) as { ok?: boolean; result?: { status?: string }; description?: string } | null;
    if (!body?.ok) {
      console.error("getChatMember failed", res.status, body?.description);
      return { ok: false, message: "Подписка не найдена" };
    }
    if (!G.SUBSCRIBED.includes(body.result?.status ?? "")) return { ok: false, message: "Подписка не найдена" };
    return apply(data, (p) => G.claimTask(p, data.task));
  });

export const leaderboardFn = createServerFn({ method: "GET" }).handler(async () => {
  const s = await db();
  const { data } = await s
    .from("players")
    .select("tg_id,username,xp,level,card_no")
    .order("level", { ascending: false })
    .order("xp", { ascending: false })
    .limit(50);
  return data ?? [];
});
