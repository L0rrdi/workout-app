# Audit + rewrite plan (2026-11-30)

> **Status 2026-11-30:** findings 1–25 are addressed and deployed (phases 1, 2, 3 and 5, plus social without photos). Still open: photos (R2), Garmin FIT import and the offline write queue. See CLAUDE.md.

The full codebase was read on 2026-11-30 (commit `786a43f`), along with the production D1 data: 8 users, 54 workouts (52 are the owner's), 338 exercise rows and 67 distinct exercise names. No friendships, no public workouts and no cardio entries exist yet. A backup was exported to `backups/prod-2026-11-30.sql` (gitignored).

## Findings

### Data integrity (highest risk)

1. **Non-atomic writes.** `PUT /api/workouts/[id]` updates the workout, deletes its exercises, then inserts them back one at a time. If any insert fails, or the Worker dies partway through, the workout's exercises are lost. POST, bulk and admin user deletion have the same problem (several independent statements). Fix: use `db.batch()` for every multi-statement write.
2. **Denormalized and duplicated set data.** Each exercise row stores `sets/reps/weight` (a summary: "max weight", "first set's reps") _and_ `set_data` JSON (the real sets). Every page re-parses `set_data` with `JSON.parse` but without try/catch in `[id]` and `progress`, so one bad row crashes the page. Records/PRs read the summary columns, so PRs ignore the real sets. The workout list's volume uses `sets*reps*weight`, which is wrong for any workout with uneven sets.
3. **Cardio is a hack.** It's stored as an "exercise" with `sets=1 reps=1` and `{cardio:true,...}` stuffed into `set_data`.
4. **No exercise identity.** Names are free text, so the data has `chest-fly`, `chest-flyv2`, `chest-fly-cable` and `... (malta)` variants. Progress, PRs and "last time" hints match on `lower(name)` and split one lift's history across many names.
5. **Templates are unvalidated.** `POST/PUT /api/templates` stores any JSON body as-is. Note also that `validate.ts` caps reps at 1000 and weight at 10000 but accepts NaN-free floats for `sets`.
6. Bulk import ignores `notes/duration/visibility` and builds ids with `Date.now()+Math.random()` on the client. The server overrides them, but only if the id is empty.
7. Dates use `new Date().toISOString()` (UTC) for "today", so a workout logged after midnight UTC+1 gets yesterday's date. This is the same off-by-one-hour class of bug in several places: `relativeDate`, `weekStart` and `periodStart`.

### Security

8. **API tokens are stored in plaintext** and never expire. They are auto-created at every first login even though nothing uses them. Sessions are stored as raw ids, which is acceptable, but hashing them would be cheap.
9. **Admin check by email string** is duplicated in 4 places, _and_ `+layout.svelte` hardcodes the owner's email. Fix: put a role on `users`, enforced once in `hooks.server.ts`.
10. Admin `GET /api/workouts/[id]` returns any user's workout, which is fine, but the page then edits through `PUT`, which (correctly) 404s, so the admin view is half-broken.
11. The CSP allows `'unsafe-inline'` scripts. SvelteKit supports nonce/hash CSP (`kit.csp`), so it isn't needed.
12. Logout is a `GET` link, so any page can log you out with an `<img src>`. Make it a POST form.
13. `.dev.vars` has an unused `SESSION_SECRET`.

### Architecture

14. **Every page fetches `/api/workouts` (the entire history) client-side in `onMount`**, then filters in the browser. There's no SSR data, a loading flash on every page, and it scales with history size. Use server `load` functions with targeted queries.
15. Auth/DB boilerplate (`db = platform?.env.DB; user = getUser(); if (!user) 401`) is repeated in ~20 handlers. Move it to `hooks.server.ts` → `event.locals.user` / `locals.db`.
16. Huge copy-pasted pages: `workouts/new` (889 lines) and `workouts/[id]` (634) duplicate the whole set editor, drag-and-drop, autocomplete, "last time" lookup and template editor. `progress` is 495 lines. `classifyWorkout`, `fmt`, `noExp`, `maxWeight` and `getSets` are each redefined in 3–5 files.
17. `$derived(() => ...)` is used as "derived function" everywhere (`streak()`, `filtered()`), which re-runs on every call and isn't memoized. Use `$derived` / `$derived.by`.
18. "Push/Pull/Legs" day classification is a substring match on the title.
19. Hand-written D1 typings in `app.d.ts`. Use `wrangler types`.
20. No tests at all. `parser.ts` is unused except by the single-workout import page.
21. Dependencies: SvelteKit 2.57 → 3.4 is available (a breaking change: `#lib` → `#lib`, config moves into `vite.config`, Cloudflare `platform.env` → `cloudflare:workers`). The adapter is 7 → 9.

### UX

22. Desktop-first top nav plus a hamburger menu on phones, though it's used as a PWA at the gym. There's no bottom tab bar, and the Profile menu is hover-only (it doesn't work on touch).
23. Weight inputs have `step="0.5"`, so browser validation flags 1.25 kg / 22.25 kg (the Svillo card **"Decimals don't work"**). A keydown filter also blocks `,`, the decimal key on Norwegian keyboards.
24. Logging a workout means filling a long form _after_ the session. There's no "live workout" mode (start → tick sets → rest timer → finish), which is the core loop of gym apps.
25. The heatmap, records and progress pages are all separate, with redundant filters.

## Rewrite plan

Keep the stack (Cloudflare Workers + D1 + SvelteKit 5 runes + Tailwind 4), upgraded to **SvelteKit 3**. The app is rebuilt module by module rather than patched.

### Phase 1: Foundation

- Upgrade to SvelteKit 3 / adapter-cloudflare 9 / Vite 8, and generate the D1 types.
- `hooks.server.ts`: session → `locals.user`, an auth gate, an admin gate (`users.role`), and security headers with nonce CSP.
- `src/lib/server/`: a repository layer (`workouts.ts`, `exercises.ts`, `templates.ts`, `social.ts`, `stats.ts`). All multi-statement writes use `db.batch()`.
- **Schema v2** (migration 0014+), with existing data migrated in SQL:
  - `exercises`: a per-user catalog (name, muscle group, equipment, unilateral, archived, aliases)
  - `workouts` (+ `kind` strength|cardio, `started_at`/`ended_at`, `distance_m`, `moving_s`, `source` manual|garmin|import, `external_id`)
  - `workout_exercises` (workout ↔ exercise, position, notes)
  - `sets` (position, reps, weight_kg, kind: warmup|working|drop|failure, rpe, side L/R/both)
  - weights are stored in kg and displayed in the user's unit preference
  - `templates` + `template_exercises`, `body_weights`, `user_settings`
  - social: `kudos`, `comments`, `media` (R2)
- Vitest unit tests (stats, PRs/e1RM, migrations on a local D1/SQLite) and a Playwright smoke test.

### Phase 2: Apple-style UI shell

- A system font stack (SF on Apple devices), light and dark modes following the system, large titles, inset grouped lists, segmented controls, sheets/modals, a bottom tab bar on phone (Feed · Workouts · **Start** · Progress · You), a sidebar on desktop, and safe-area insets.
- A shared component kit: `ListGroup`, `Row`, `Sheet`, `Segmented`, `Stepper`, `NumberField` (decimal-safe, accepts `,`), `ExercisePicker` and `Chart`.

### Phase 3: Core logging

- A **live workout** mode (start → tick sets, prefilled from last time → rest timer → finish → summary), plus a "log past workout" form using the same editor. A draft persists locally and can be resumed.
- Exercise catalog pages (history per exercise, PRs, estimated 1RM, merge/rename).
- Progress: one exercise chart (top set / e1RM / volume), body weight, weekly volume and the heatmap.
- Templates/routines.

### Phase 4: Social (Strava-like)

- A feed of activity cards: stats header (duration, volume, sets, PRs), photo carousel (R2), kudos, comments.
- Friend profiles (a public version of You), friend search/requests, and per-workout visibility (private / friends).

### Phase 5: Agent (MCP)

- A remote **MCP server on the Worker** (`/mcp`), with OAuth 2.1 via `@cloudflare/workers-oauth-provider` so it works as a custom connector in claude.ai / the Claude phone app _and_ in Claude Code, on the user's subscription. There's no API key or per-token cost, which mirrors how Svillo's agent avoids the API.
- Tools: search/list/get workouts, create/edit workouts, exercise catalog (list, rename, **merge duplicates**, set muscle group/equipment), templates, stats/PRs and body weight. Destructive tools (merge, delete) return a preview first and need a `confirm` argument.

### Phase 6: Integrations

- Garmin Fenix 8: start with **.FIT file import** (drag in or share from the Garmin Connect export), which needs no partner approval. The official Garmin Connect Developer Program push integration requires an approved business application and is unlikely to be granted for a personal app.
- PWA offline write queue.

### Kept / removed

- The admin panel stays (user list, stats, per-user view, delete user), moved behind `role = 'admin'`.
- Removed: the unused API-token auto-creation (replaced by OAuth for MCP), the paste-text single import (folded into the agent and bulk import), and the hardcoded email.
