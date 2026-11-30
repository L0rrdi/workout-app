# CLAUDE.md — workout-app

Personal workout tracker + social feed. SvelteKit (Svelte 5 runes) · TypeScript · Tailwind v4 · Chart.js · Cloudflare Workers + D1. Live at https://workout-app.nosviland.workers.dev (also installable as a PWA).

**Read before coding:** `workout_app_handoff_v3.md` (Svelte 5 syntax rules + PowerShell gotchas — the user is a beginner, keep code simple) and `frontend_rules.md` (design system: dark neutral-950, white/opacity surfaces, no default blue/indigo, no transition-all). Dev/deploy/migration commands are in `README.md`.

## Current status (2026-07-09) — ⏸️ SHELVED

Paused by choice, not blocked. Everything below is **deployed and working** in production.

**Done ✅**

- API hardening: input validation (`src/lib/validate.ts` — all workout endpoints), server-side UUID ids, `created_at`/`updated_at` (migration 0011). svelte-check: 0 errors.
- **You tab** (`/you`): stat cards, GitHub-style activity heatmap (`src/lib/components/Heatmap.svelte`, 3/6/12-month toggle), recent workouts.
- **Duration tracking**: `duration_minutes` (0012), field on new/edit forms, cardio auto-derives from its time inputs.
- **PWA**: manifest + generated barbell icons (`static/`), service worker (`src/service-worker.ts` — cache-first assets, network-first `/api/workouts` with offline read fallback), iOS Add-to-Home-Screen metas.
- **Social foundation** (0013): `friendships` table + `visibility` (`private`|`public`, default private) on workouts; `/api/friends` (send/accept/decline/unfriend, mutual request auto-accepts), `/api/users/search`, `/api/feed`; `/friends` and `/feed` pages; visibility toggle on new/edit.

**Next when resuming (in priority order)**

1. Photo posts — needs a Cloudflare R2 bucket, upload endpoint, images on feed cards.
2. Friend profile pages (a public, reduced version of `/you`).
3. PWA offline write-queue (queue POST/PUT while offline, sync on reconnect — `updated_at` exists for conflict handling).
4. Refactor `progress/+page.svelte` (495 lines) before adding more charts.

**Gotchas**

- Migrations: `npx wrangler d1 migrations apply workout-app-db --remote`. The tracker was backfilled 2026-07-09 (0004–0010 were originally applied by hand); it works normally now.
- Windows build lock: if `EPERM .svelte-kit\cloudflare`, delete that folder and rebuild.
- Wrangler OAuth expires occasionally → `npx wrangler login` in an interactive terminal.
- Any workout API change must keep `validate.ts` in sync.
- Commits: author as l0rrdi, no Claude co-author trailer.
