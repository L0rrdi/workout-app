# Workout

Workout tracker with a live logging mode, progress charts, a friends feed, and a Claude connector.

**Stack:** SvelteKit 3 (Svelte 5) · TypeScript · Tailwind 4 · Cloudflare Workers + D1 · zod

```sh
npm install
npm run dev          # local, uses local D1 (.wrangler/state)
npx vitest run       # unit tests
npm run check        # svelte-check
npm run build && npx wrangler deploy
```

Migrations live in `migrations/`. Back up first, then apply:

```sh
npx wrangler d1 export workout-app-db --remote --output backups/before.sql
CI=1 npx wrangler d1 migrations apply workout-app-db --remote
```

## Connect Claude

Add `https://workout-app.nosviland.workers.dev/mcp` as a custom connector in Claude, or:

```sh
claude mcp add --transport http workout https://workout-app.nosviland.workers.dev/mcp
```

You sign in and approve access once. Claude can then log workouts, read your history and stats, and organize the exercise catalog (merge duplicates, set muscle groups).

See `CLAUDE.md` for architecture notes and `AUDIT.md` for the 2026-11-30 audit.
