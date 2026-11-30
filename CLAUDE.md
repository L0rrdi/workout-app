# CLAUDE.md — workout-app

Personal workout tracker + Strava-style social feed + Claude connector (MCP).
SvelteKit **3** (Svelte 5 runes) · TypeScript · Tailwind 4 · Cloudflare Workers + D1 · zod.
Live at https://workout-app.nosviland.workers.dev (installable PWA). Full rewrite on 2026-11-30, see `AUDIT.md` for the findings and plan.

The user doesn't want explanations or beginner-style steps. Commit as **l0rrdi, with no Claude co-author trailer**. Deploying to prod (including remote D1 migrations) is allowed, but take a backup first (see below).

## Layout
- `src/lib/domain/`: pure logic shared by client, server and MCP: `types.ts`, `schemas.ts` (zod inputs for API + MCP), `stats.ts` (e1RM Epley 1–12 reps, PRs, volume), `units.ts` (**all weights stored in kg**, display kg/lbs, `parseDecimal` accepts `,`), `dates.ts` (local `YYYY-MM-DD` strings, tz from the `tz` cookie).
- `src/lib/server/`: `db.ts` (D1 helpers; `batch()` for every multi-statement write), `auth.ts` (Google login, sessions stored as SHA-256 of the cookie token, sliding 60-day expiry), `repo/*.ts` (all SQL), `oauth.ts` + `mcp.ts` (Claude connector), `http.ts`.
- `src/hooks.server.ts`: session → `locals.user`, the auth gate (public list), `/admin` + `/api/admin` gated on `users.role='admin'`, and **our own CSRF check** (Kit's is disabled via `csrf.trustedOrigins: ['*']` because it rejects origin-less form POSTs, which OAuth token requests are; only `/oauth/token` and `/oauth/revoke` are exempt).
- `src/lib/ui/`: Apple-style components (`Section`/`Row` inset lists, `Sheet`, `Segmented`, `NumberField`, `ExercisePicker`, `WorkoutEditor`, `charts/*` hand-rolled SVG). Tokens are in `src/app.css` (light + dark). Use `.inverse` for label-filled chips (`text-[var(--bg)]` doesn't work as a color in TW4).
- `src/lib/client/`: `api()` fetch wrapper, `store` (safe localStorage), toasts, `editor.ts` (editor state ⇄ `WorkoutInput`).
- Main menu (Strava-style, phone tab bar + desktop sidebar in `+layout.svelte`): **Home** `/` (feed; `HomeHeader` = avatar, search → `/friends?search=1`, bell → `/notifications`) · **Friends** `/friends` (+ `/u/[id]`) · **Record** `/workouts/new` (raised centre button, shows live timer) · **Train** `/templates` | `/exercises` (`TrainHeader` tabs) · **You** `/you` (progress) | `/workouts` (activities) via `YouHeader`. `/progress` redirects to `/you`. Also `/workouts/[id]` (+`/edit`), `/settings` (+`/connections`), `/import`, `/admin`. Notifications = kudos/comments on your workouts + friend requests, unread via `users.notifications_seen_at` (migration 0016), layout badge refreshed with `invalidate('app:unread')`. JSON API under `/api/*`.
- Schema (migration `0014_schema_v2.sql`): `exercises` (per-user catalog, unique name NOCASE) + `exercise_aliases`, `workouts` (kind strength/run/…, duration_s, distance_m, visibility private|friends), `workout_exercises`, `sets` (weight_kg, reps, kind warmup|working|drop|failure, rpe, side), `templates` + `template_exercises`, `body_weights`, `kudos`, `comments`, `media` (table only, no R2 yet), `friendships`. OAuth tables are in `0015_oauth.sql`.

## Live workout editor
`WorkoutEditor.svelte` has three modes. `live` has a timer, ticks sets and runs a rest timer; its draft lives in localStorage `draft:new` and survives reloads and navigation. `log` is for a past workout (`draft:log`). `edit` works on an existing workout. The "previous" column and the placeholders come from `lastSetsByExercise`, and ticking an empty set copies the previous values. Only ticked sets are saved in live mode.

## Claude connector (MCP)
`POST /mcp` is a stateless JSON-RPC server with 16 tools: workouts CRUD, exercise catalog with bulk `update_exercises` and `merge_exercises` (preview → confirm), stats, routines and body weight. Auth is OAuth 2.1: discovery at `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server`, DCR at `/oauth/register`, consent at `/oauth/authorize`, PKCE S256, rotating refresh tokens, and hashed tokens in D1. Users add `https://workout-app.nosviland.workers.dev/mcp` as a custom connector (claude.ai / phone app) or with `claude mcp add --transport http workout <url>`. Connected apps can be revoked in `/settings/connections`.

## Commands
- Dev: `npm run dev` (local D1 in `.wrangler/state`). Unit tests: `npx vitest run`. Types: `npm run check`.
- Build/deploy: `npm run build && npx wrangler deploy` (adapter 9 writes `.wrangler/deploy/config.json`; `wrangler.json` must not have `main`).
- Migrations: **back up first** with `npx wrangler d1 export workout-app-db --remote --output backups/<name>.sql` (`backups/` is gitignored). Then run `CI=1 npx wrangler d1 migrations apply workout-app-db --remote`.
- To restore a backup into local D1, reorder it so the CREATE statements come first. The export creates `workouts` before `users`, which breaks a plain import.
- Run `npx wrangler types` after changing `wrangler.json` (generates `worker-configuration.d.ts`).
- E2E checks: Playwright from `Projects\Roblox\Sviblox\node_modules` against `npm run dev` / `vite preview`, with a session row inserted in local D1 (hash = SHA-256 of the cookie). In Git Bash set `MSYS_NO_PATHCONV=1`, or `/paths` get mangled.

## Kit 3 gotchas
`#lib/...ts` imports (no `$lib`), `$app/env` (not `$app/environment`), `import { env } from 'cloudflare:workers'` (no `platform.env`), `goto(url, { replace, reset, refreshAll })`, `redirect(…, { external: true })` for off-site redirects, `handleError({ kind, error })`, service worker lives in `src/service-worker/` with its own tsconfig and `$app/manifest`. `structuredClone` fails on `$state` proxies, so use `$state.snapshot`.

## Status (2026-11-30)
Rewrite deployed: phases 1–3 and 5 of `AUDIT.md`, plus social (feed, kudos, comments, friend profiles). The data migration was verified (54 workouts / 746 sets / volume identical).
Next:
1. Photos on workouts (R2 bucket + upload + feed carousel; the `media` table already exists).
2. Garmin Fenix 8: `.FIT` file import.
3. PWA offline write queue (the live draft already survives offline; saving needs a connection).
4. Exercise names are still raw (`Chest-flyv2`, `(malta)` …). The connector is built for this (merge + bulk muscle groups).
