# workout-app

Personal workout tracker. Paste workout text ("Bench Press 3x8 60kg"), it gets parsed into structured data, saved, and visualized. Multi-user with Google login.

**Stack:** SvelteKit (Svelte 5 runes) · TypeScript · TailwindCSS · Chart.js · Cloudflare Workers + D1

## Development

```sh
npm install
npm run dev
```

## Checks

```sh
npm run check    # svelte-check / typescript
npm run lint     # prettier + eslint
```

## Database (Cloudflare D1)

Schema lives in `migrations/` (sequential SQL files). Apply new migrations:

```sh
npx wrangler d1 migrations apply workout-app-db --remote   # production
npx wrangler d1 migrations apply workout-app-db --local    # local dev
```

## Deploy

```sh
npm run build
npx wrangler deploy
```

If the build fails with `EPERM .svelte-kit\cloudflare` (Windows file lock):

```sh
Remove-Item -Recurse -Force .svelte-kit\cloudflare
npm run build
npx wrangler deploy
```

## Architecture notes

- **Auth:** Google OAuth → session cookie (30 days). API also accepts `Authorization: Bearer wkt_...` tokens (see `/api/auth/token`) — built for a future iOS/PWA client.
- **API:** `/api/workouts` (+ `/bulk`, `/[id]`), `/api/templates`. All endpoints validate input (`src/lib/validate.ts`) and check ownership.
- **Parser:** `src/lib/parser.ts` — turns raw workout text lines into `{name, sets, reps, weight, unit}`.
- See `workout_app_handoff_v3.md` for working conventions (Svelte 5 rules, PowerShell gotchas).
