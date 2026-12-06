import { describe, expect, it } from "vitest";
import { addFriend, cardLook, parseRef, setSkin, withEarned, canUpgrade, claimDaily, claimTask, redeemCode, sortLeaderboard, upgradeCard, type Player } from "@/lib/game";

const base: Player = { tg_id: 1, username: "a", card_no: 1, xp: 0, level: 1, used_codes: [], tasks_done: [], daily_streak: 0, last_daily: null, friends_count: 0, ref_rewards: [], total_earned_xp: 0, active_card_skin: null, active_status_skin: null };

describe("game rules", () => {
  it("promo codes are case-insensitive and one-time", () => {
    const r = redeemCode(base, "start100");
    expect(r.ok && r.player.xp).toBe(300);
    if (r.ok) expect(redeemCode(r.player, "START100").ok).toBe(false);
  });
  it("MEGA5000 and ULTRA5000 give 5000 each", () => {
    expect(redeemCode(base, "MEGA5000").ok && 1).toBe(1);
    const r = redeemCode(base, "ultra5000");
    expect(r.ok && r.player.xp).toBe(5000);
  });
  it("upgrade costs 300/1000/1500/2500, max LVL 5", () => {
    const costs = [300, 1000, 1500, 2500];
    costs.forEach((c, i) => {
      const r = upgradeCard({ ...base, level: i + 1, xp: c });
      expect(r.ok && [r.player.level, r.player.xp]).toEqual([i + 2, 0]);
      expect(canUpgrade({ level: i + 1, xp: c - 1 })).toBe(false);
    });
    expect(upgradeCard({ ...base, level: 5, xp: 99999 }).ok).toBe(false);
    expect(canUpgrade({ level: 5, xp: 99999 })).toBe(false);
  });
  it("daily bonus once per 24h, streak rewards grow", () => {
    const now = Date.now();
    const r = claimDaily(base, now);
    expect(r.ok && r.player.xp).toBe(50);
    if (r.ok) {
      expect(claimDaily(r.player, now + 1000).ok).toBe(false);
      const d2 = claimDaily(r.player, now + 25 * 3600e3);
      expect(d2.ok && d2.player.xp).toBe(150);
    }
  });
  it("channel task gives 200 once", () => {
    const r = claimTask(base, "sub_vaultx");
    expect(r.ok && r.player.xp).toBe(200);
    if (r.ok) expect(claimTask(r.player, "sub_vaultx").ok).toBe(false);
  });
  it("ranking by level first, then XP", () => {
    expect(sortLeaderboard([{ xp: 10000, level: 2 }, { xp: 0, level: 3 }, { xp: 50, level: 2 }])).toEqual([{ xp: 0, level: 3 }, { xp: 10000, level: 2 }, { xp: 50, level: 2 }]);
  });
  it("referral link: ref_<id>, never yourself", () => {
    expect(parseRef("ref_42", 7)).toBe(42);
    expect(parseRef("ref_7", 7)).toBeNull();
    expect(parseRef("abc", 7)).toBeNull();
  });
  it("friend milestones: 1 and 5 friends give +200 once each", () => {
    let p = base;
    const xps: number[] = [];
    for (let i = 0; i < 6; i++) { p = addFriend(p); xps.push(p.xp); }
    expect(xps).toEqual([200, 200, 200, 200, 400, 400]);
    expect(p.total_earned_xp).toBe(400);
  });
  it("total earned counts gains, not spending", () => {
    const after = withEarned({ ...base, xp: 500, total_earned_xp: 500 }, { ...base, xp: 200 });
    expect(after.total_earned_xp).toBe(500);
    expect(withEarned(base, { ...base, xp: 300 }).total_earned_xp).toBe(300);
  });
  it("skins unlock by friends/level and never change level or XP", () => {
    expect(setSkin(base, "card", "candy").ok).toBe(false);
    const r = setSkin({ ...base, friends_count: 3, xp: 77 }, "card", "candy");
    expect(r.ok && [r.player.level, r.player.xp, cardLook(r.player)]).toEqual([1, 77, "candy"]);
    expect(setSkin(base, "status", "newyear").ok).toBe(false);
    expect(setSkin({ ...base, level: 2 }, "card", "lvl3").ok).toBe(false);
  });
});
