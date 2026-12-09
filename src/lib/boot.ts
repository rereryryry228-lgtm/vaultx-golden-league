// Client startup helpers: never let telegram.org or the database hold the first screen.
import type { Player } from "./game";

export type TgUser = { tg_id: number; username: string; first_name?: string; start_param?: string };
type TgApp = {
  ready: () => void;
  expand: () => void;
  openTelegramLink?: (url: string) => void;
  initDataUnsafe?: { start_param?: string; user?: { id: number; username?: string; first_name?: string } };
};

export function tgApp(): TgApp | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TgApp } }).Telegram?.WebApp;
}

/** Resolves once the Telegram script is ready, or after `ms` at most. */
export function waitForTelegram(ms: number): Promise<void> {
  return new Promise((done) => {
    const t0 = Date.now();
    const tick = () => (tgApp()?.initDataUnsafe?.user || Date.now() - t0 >= ms ? done() : setTimeout(tick, 25));
    tick();
  });
}

/** Telegram also passes the launch data in the URL hash (tgWebAppData), usable without the script. */
export function parseLaunchParams(hash: string): { user?: { id: number; username?: string; first_name?: string }; start_param?: string } {
  const raw = new URLSearchParams(hash.replace(/^#/, "")).get("tgWebAppData");
  if (!raw) return {};
  const data = new URLSearchParams(raw);
  const out: ReturnType<typeof parseLaunchParams> = {};
  try {
    const u = JSON.parse(data.get("user") ?? "null") as { id?: unknown; username?: string; first_name?: string } | null;
    if (u && typeof u.id === "number") out.user = { id: u.id, ...(u.username ? { username: u.username } : {}), ...(u.first_name ? { first_name: u.first_name } : {}) };
  } catch { /* ignore malformed */ }
  const sp = data.get("start_param");
  if (sp) out.start_param = sp;
  return out;
}

export function getTgUser(): TgUser | null {
  const app = tgApp();
  try { app?.ready(); app?.expand(); } catch { /* old clients */ }
  const url = parseLaunchParams(window.location.hash);
  const u = app?.initDataUnsafe?.user ?? url.user;
  if (!u) return null;
  return {
    tg_id: u.id,
    username: (u.username || u.first_name || `id${u.id}`).slice(0, 64),
    ...(u.first_name ? { first_name: u.first_name.slice(0, 64) } : {}),
    ...(url.start_param ? { start_param: url.start_param } : {}),
  };
}

/** Runs a request with a per-try timeout and retries with backoff on failure. */
export async function retrying<T>(fn: () => Promise<T>, timeoutMs = 5000, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await Promise.race([fn(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs))]);
    } catch (e) {
      last = e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw last;
}

const KEY = "vaultx:player:";
export function readCachedPlayer(id: number): Player | null {
  try { const v = localStorage.getItem(KEY + id); return v ? (JSON.parse(v) as Player) : null; } catch { return null; }
}
export function writeCachedPlayer(p: Player) {
  try { localStorage.setItem(KEY + p.tg_id, JSON.stringify(p)); } catch { /* storage full or blocked */ }
}
