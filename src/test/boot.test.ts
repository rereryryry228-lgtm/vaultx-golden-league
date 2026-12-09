import { describe, expect, it } from "vitest";
import { parseLaunchParams } from "@/lib/boot";

describe("parseLaunchParams", () => {
  it("reads user and start_param from tgWebAppData in the URL hash", () => {
    const data = new URLSearchParams({ user: JSON.stringify({ id: 42, username: "neo" }), start_param: "ref_7" }).toString();
    const r = parseLaunchParams("#tgWebAppData=" + encodeURIComponent(data) + "&tgWebAppVersion=8.0");
    expect(r.user?.id).toBe(42);
    expect(r.start_param).toBe("ref_7");
  });
  it("returns nothing without launch data", () => {
    expect(parseLaunchParams("")).toEqual({});
  });
});
