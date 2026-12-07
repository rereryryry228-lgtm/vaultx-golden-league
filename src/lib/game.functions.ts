import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import * as G from "./game";

const user = z.object({
  tg_id: z.number().int(),
  username: z.string().min(1).max(64),
  first_name: z.string().max(64).optional(),
});
type U = z.infer<typeof user>;
const COLS = "tg_id,username,card_no,xp,level,used_codes,tasks_done,daily_streak,last_daily,friends_count,ref_rewards,total_earned_xp,active_card_skin,active_status_skin,inviter_id,referral_counted";
type Row = G.Player & { inviter_id: number | null; referral_counted: boolean };

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadOrCreate(u: U, ref?: string): Promise<Row> {
  const s = await db();
  const { data } = await s.from("players").select(COLS).eq("tg_id", u.tg_id).maybeSingle();
  if (data) return data as Row;
  let inviter = G.parseRef(ref, u.tg_id);
  if (inviter) {
    const { data: inv } = await s.from("players").select("tg_id").eq("tg_id", inviter).maybeSingle();
    if (!inv) inviter = null;
  }
  const { data: created, error } = await s
    .from("players")
    .insert({ tg_id: u.tg_id, username: u.username, first_name: u.first_name ?? null, inviter_id: inviter })
    .select(COLS)
    .single();
  if (error || !created) {
    const { data: again } = await s.from("players").select(COLS).eq("tg_id", u.tg_id).single();
    if (again) return again as Row;
    throw new Error("Не удалось создать игрока");
  }
  return created as Row;
}

/** Credits the inviter once, the first time an invited player does a target action. */
async function creditInviter(p: Row) {
  if (!p.inviter_id || p.referral_counted) return;
  const s = await db();
  const { data: claimed } = await s.from("players").update({ referral_counted: true })
    .eq("tg_id", p.tg_id).eq("referral_counted", false).select("tg_id");
  if (!claimed?.length) return;
  for (let i = 0; i < 3; i++) {
    const { data: inv } = await s.from("players").select(COLS).eq("tg_id", p.inviter_id).maybeSingle();
    if (!inv) return;
    const before = inv as Row;
    const next = G.addFriend(before);
    const { data: ok } = await s.from("players").update({
      friends_count: next.friends_count, xp: next.xp, total_earned_xp: next.total_earned_xp, ref_rewards: next.ref_rewards,
    }).eq("tg_id", before.tg_id).eq("friends_count", before.friends_count).eq("xp", before.xp).select("tg_id");
    if (ok?.length) return;
  }
}

async function apply(u: U, fn: (p: G.Player) => G.ActionResult, target = false): Promise<G.ActionResult> {
  const p = await loadOrCreate(u);
  const res = fn(p);
  if (!res.ok) return res;
  const r = { ...res, player: G.withEarned(p, res.player) };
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
      total_earned_xp: r.player.total_earned_xp,
      active_card_skin: r.player.active_card_skin,
      active_status_skin: r.player.active_status_skin,
    })
    .eq("tg_id", u.tg_id)
    .eq("xp", p.xp); // optimistic lock against double submits
  if (error) return { ok: false, message: "Ошибка сохранения" };
  if (target) await creditInviter(p);
  return r;
}

export const initPlayer = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ ref: z.string().max(64).optional() }).parse(d))
  .handler(async ({ data }): Promise<G.Player> => loadOrCreate(data, data.ref));

export const profileFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => {
    const p = await loadOrCreate(data);
    const s = await db();
    const [{ count: higher }, { count: same }] = await Promise.all([
      s.from("players").select("tg_id", { count: "exact", head: true }).gt("level", p.level),
      s.from("players").select("tg_id", { count: "exact", head: true }).eq("level", p.level).gt("xp", p.xp),
    ]);
    return { rank: (higher ?? 0) + (same ?? 0) + 1 };
  });

export const skinFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ kind: z.enum(["card", "status"]), id: z.string().max(32) }).parse(d))
  .handler(async ({ data }) => apply(data, (p) => G.setSkin(p, data.kind, data.id)));

export const redeemCodeFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ code: z.string().max(32) }).parse(d))
  .handler(async ({ data }) => apply(data, (p) => G.redeemCode(p, data.code), true));

export const upgradeFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => apply(data, G.upgradeCard));

export const dailyFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.parse(d))
  .handler(async ({ data }) => apply(data, (p) => G.claimDaily(p, Date.now()), true));

export const taskFn = createServerFn({ method: "POST" })
  .inputValidator((d) => user.extend({ task: z.string().max(32) }).parse(d))
  .handler(async ({ data }): Promise<G.ActionResult> => {
    const t = G.TASKS.find((x) => x.id === data.task);
    if (!t) return { ok: false, message: "Задание не найдено" };
    const token = process.env["TELEGRAM_BOT_TOKEN"];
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
    return apply(data, (p) => G.claimTask(p, data.task), true);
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

export const publicProfileFn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ tg_id: z.number().int() }).parse(d))
  .handler(async ({ data }) => {
    const s = await db();
    const { data: p } = await s.from("players")
      .select("tg_id,username,card_no,xp,level,friends_count,total_earned_xp,active_card_skin,active_status_skin")
      .eq("tg_id", data.tg_id).maybeSingle();
    if (!p) return null;
    const [{ count: higher }, { count: same }] = await Promise.all([
      s.from("players").select("tg_id", { count: "exact", head: true }).gt("level", p.level),
      s.from("players").select("tg_id", { count: "exact", head: true }).eq("level", p.level).gt("xp", p.xp),
    ]);
    return { ...p, rank: (higher ?? 0) + (same ?? 0) + 1 };
  });
