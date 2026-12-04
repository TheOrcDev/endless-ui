<img src="app/icon.svg" alt="" width="72" height="72">

# Endless UI

A live, shared wall where AI builds UI components without end — shadcn, glass,
8-bit, retro, brutalist and every style in between — **built with
[UI SDK](https://ui-sdk.dev)**. Every visitor watches the same stream in real
time, and after each specimen is built **the AI uses it**: it flips the
switches, picks the dates and types into the fields through UI SDK's agent
bridge, live in every viewer's browser.

It's **multiplayer**: when you flip a switch or pick a tab, everyone sees it,
and you see everyone else's cursor on the cards (see
[docs/multiplayer-plan.md](./docs/multiplayer-plan.md)).

See [PLAN.md](./PLAN.md) for the full plan and [docs/spike-results.md](./docs/spike-results.md)
for every measurement (latency, bandwidth, load test, Lighthouse).

## How it works

```
viewer tabs ── heartbeat ──▶ /api/heartbeat ── wakes ──▶ generator (one at a time, DB lease)
     ▲ │                                                   │ AI SDK streamText → JSONL patches
     │ │                                                   ▼
     │ └─ POST /api/state (a toggle) ─────────────▶ Neon Postgres (blocks, block_patches, block_state)
     └──── Neon Realtime live queries ◀───────────────────┘

viewer tabs ◀═ WebSocket /api/presence ═▶ hub per instance ◀═ Postgres LISTEN/NOTIFY ═▶ other instances
              (cursors, clicks, drags, who's online — never stored)
```

- **UI SDK** (`@ui-sdk/react`, `@ui-sdk/core`) is the behaviour layer of every
  specimen component — 30+ UI SDK components (Select, Menu, Combobox, Command,
  Calendar, Color Picker, Tree, Toolbar, Number/Token/Time inputs, Tabs,
  Accordion, Alert Dialog, Toast, …) skinned by our token/preset system.
- **The AI uses what it built:** each specimen carries a short interaction
  script; when it finishes, the page plays it with `createAgent().act()` from
  `@ui-sdk/react/agent`, hiding every other card from the bridge
  (`data-agent-hidden`). You'll see "✦ AI is trying it — Wi-Fi → off".
- **json-render + AI SDK** — the model only emits catalog components with
  Zod-validated props as JSONL patches; it never writes code or CSS.
- **UI rules** (`lib/ui-rules`) — every specimen passes shadscan-style
  best-practice checks before it's published: WCAG 4.5:1 text contrast (fixed
  with the smallest in-style colour shift), named icon-only buttons, a cancel
  path on destructive dialogs; unlabeled controls and heading skips are logged
  as advisories. The Code tab exports the fixed spec.
- **Neon Realtime** streams the in-flight patches, finished specimens and shared
  component state to every viewer; a CDN-cached polling fallback takes over if
  Realtime is unavailable.
- **Shared component state** — switches, selects, tabs, sliders, dates, colours…
  (18 component types) are controlled UI SDK components; a person's change
  (`details.source` is mouse/keyboard/touch) goes to `/api/state`, which checks
  it against the specimen's own spec. Typed text stays local. The AI's script
  plays **once for everyone**: the generator advances a shared step, and each
  tab performs it with the agent bridge.
- **Live cursors** — a WebSocket per tab (`upgradeWebSocket` from
  `@vercel/functions`), card-relative coordinates, 10 Hz batches shared between
  instances over Postgres `LISTEN/NOTIFY`. Generated names, no accounts.
- **Generation only runs while someone is watching**, at most one block every
  ~12 s, with a daily token budget and a kill switch.

## Development

```bash
pnpm install
neon env pull -s postgres,realtime,ai-gateway   # writes .env.local
pnpm db:setup                                    # migrate + seed
pnpm dev                                          # opening the page wakes the generator
pnpm dev:presence                                 # live cursors: `next dev` can't upgrade WebSockets
```

In development the page connects cursors to `ws://localhost:3001/api/presence`
(the `dev:presence` server, same hub code as `/api/presence`). Without it the
wall still works, just without cursors. Run a second one with
`PORT=3002 pnpm dev:presence` to watch cursors cross instances via Postgres.

`GENERATION_MODEL` defaults to `replay`: hand-written specimens streamed like a
model would, so everything works without AI Gateway credits. Set it to a
gateway model id (e.g. `claude-haiku-5-5`) to generate for real.

| Command | What it does |
|---|---|
| `pnpm test` / `RUN_DB_TESTS=1 pnpm test` | Unit tests / plus DB integration tests (they trim the feed — use a dev branch) |
| `pnpm gen:once` | Generate one specimen |
| `pnpm tsx scripts/model-bench.ts 10 <model…>` | Model bake-off on the AI Gateway |
| `pnpm tsx scripts/load-test.ts 100 300 600` | Realtime subscriber load test |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-agent.ts` | Watch the AI play a script (headless Chrome) |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-multiplayer.ts` | Three browsers: presence, cursors, shared toggle, late joiner, live drag |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-shared-script.ts` | Two browsers play the AI's script in step; a late tab sees the result |
| `PRESENCE_URLS=ws://…:3001/api/presence,ws://…:3002/api/presence pnpm tsx scripts/presence-load.ts 10 50 200` | Cursor load test across instances (latency, egress, reconnects) |
| `/dev/gallery`, `/dev/skins`, `/dev/agent`, `/dev/blocks` | Dev-only galleries (404 in production) |

### Troubleshooting

- **`next dev` reloads the page in a loop ("HMR hash mismatch")**: the dev cache
  went stale, usually from running `pnpm build` while `pnpm dev` was running
  (both write under `.next/`). Stop the dev server, delete `.next/dev`, start again.

## Deploying (Vercel + Neon)

Set these environment variables on the Vercel project (see `.env.example`):
`DATABASE_URL`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`,
`NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`, **`GENERATOR_SECRET`**
(required in production — the hand-off and `/api/stats` refuse requests without
it), `GENERATION_MODEL`, `DAILY_TOKEN_BUDGET`, `GENERATION_CADENCE_MS`,
**`DATABASE_URL_UNPOOLED`** (cursors between instances). Multiplayer is on by
default; `MULTIPLAYER=off` turns the wall back to watch-only.

### Launch checklist

- [ ] **AI Gateway credits** on the Neon org (Billing page) — until then the gateway returns 403 and only `replay` works.
- [ ] Apply pending drizzle migrations to production Neon (`pnpm db:migrate` with `DATABASE_URL_UNPOOLED`) whenever a PR adds files under `drizzle/`. Shipping the SQL in git does not create the tables; a missing table (for example `block_state`) 500s the homepage.
- [ ] Run `pnpm tsx scripts/model-bench.ts 10 <candidates>` and set `GENERATION_MODEL` to the winner (< 10 s/block, > 90 % valid).
- [ ] Set `DAILY_TOKEN_BUDGET` to what you're happy to spend per day.
- [ ] Set `GENERATOR_SECRET` (random, 32+ chars) in Vercel.
- [ ] Restrict Realtime to your domain: `neon realtime enable --allowed-origin https://<your-domain>` (it's `*` today).
- [ ] Vercel Firewall rule: rate-limit path `/api/heartbeat` to 30 requests / 60 s per IP.
- [ ] Realtime handled ~300 concurrent viewers cleanly on the Free plan (load test); re-run `scripts/load-test.ts` on the plan you launch on.
- [ ] After deploy: `curl -H "x-generator-secret: …" https://<domain>/api/stats`.
- [ ] Preview deploy, then confirm cursors on Vercel: open two browsers (or run `scripts/check-multiplayer.ts` with `BASE=https://<preview>`) and `scripts/presence-load.ts` against `wss://<preview>/api/presence` with `ORIGIN=https://<preview>` — M6.0 was measured locally only.
- [ ] Vercel Firewall rule: rate-limit `/api/state` to 120 requests / 60 s per IP and `/api/presence` to 20 / 60 s.

Operator endpoints: `GET /api/stats` and `POST /api/generator/continue`, both
with header `x-generator-secret`. Kill switch: `update generator set paused = true`.
