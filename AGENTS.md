<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## VaultX
- Game rules (codes, upgrades, daily, tasks) live as pure functions in src/lib/game.ts, applied server-side in src/lib/game.functions.ts — keeps XP changes off the client and testable.
- `players` table is service-role only (RLS on, no policies); all access goes through server functions keyed by Telegram id.
- Leaderboard order is level then XP (server query and sortLeaderboard) — business rule.
- Referral credit happens server-side in creditInviter with a referral_counted claim flag — prevents double counting.
- Skins live in active_card_skin/active_status_skin and only feed cardLook/statusName — must never touch level/XP.
- Telegram script loads async; the page polls briefly for window.Telegram before booting — keeps first paint unblocked.
- Startup never waits on telegram.org (max 1 s, falls back to tgWebAppData in URL hash) or on the DB: player is drawn from localStorage cache, synced via retrying() in src/lib/boot.ts — RU networks throttle foreign hosts.
- No external fonts/CDNs; system font stack only. Secondary modals are React.lazy (Extras.tsx, Modals.tsx); index route has no blocking loader.
