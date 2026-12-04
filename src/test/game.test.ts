import { describe, expect, it } from "vitest";
import { claimDaily, claimTask, redeemCode, sortLeaderboard, upgradeCard, type Player } from "@/lib/game";

const base: Player = { tg_id: 1, username: "a", card_no: 1, xp: 0, level: 1, used_codes: [], tasks_done: [], daily_streak: 0, last_daily: null };

describe("game rules", () => {
  it("promo codes are case-insensitive and one-time", () => {
    const r = redeemCode(base, "start100");
    expect(r.ok && r.player.xp).toBe(300);
    if (r.ok) expect(redeemCode(r.player, "START100").ok).toBe(false);
  });
  it("upgrade costs 300 then 1000 and reports shortfall", () => {
    const r = upgradeCard({ ...base, xp: 300 });
    expect(r.ok && [r.player.level, r.player.xp]).toEqual([2, 0]);
    const s = upgradeCard({ ...base, level: 2, xp: 400 });
    expect(s.message).toContain("600");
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
  it("partner task claimable once", () => {
    const r = claimTask(base, "official");
    expect(r.ok && r.player.xp).toBe(300);
    if (r.ok) expect(claimTask(r.player, "official").ok).toBe(false);
  });
  it("ties broken by higher level", () => {
    expect(sortLeaderboard([{ xp: 5, level: 1 }, { xp: 5, level: 3 }, { xp: 9, level: 1 }])).toEqual([{ xp: 9, level: 1 }, { xp: 5, level: 3 }, { xp: 5, level: 1 }]);
  });
});
