<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/header/glow.svg?title=Endless+UI&subtitle=AI+builds+UI+components%2C+forever.+Everyone+uses+them+together.&logo=https%3A%2F%2Fendless-ui-flame.vercel.app%2Ficon.svg&theme=blue&accent=196cff&glow=196cff&mode=dark">
    <img alt="Endless UI: AI builds UI components, forever. Everyone uses them together." src="https://shieldcn.dev/header/glow.svg?title=Endless+UI&subtitle=AI+builds+UI+components%2C+forever.+Everyone+uses+them+together.&logo=https%3A%2F%2Fendless-ui-flame.vercel.app%2Ficon.svg&theme=blue&accent=196cff&glow=196cff&mode=light" width="750">
  </picture>
</p>

<p align="center">
  <a href="https://endless-ui-flame.vercel.app"><img alt="Live demo" src="https://shieldcn.dev/badge/live-demo-196cff.svg?logo=lu:Radio"></a>
  <a href="https://ui-sdk.dev"><img alt="UI SDK beta.13" src="https://shieldcn.dev/badge/UI%20SDK-beta.13-black.svg?logo=lu:Boxes"></a>
  <a href="https://neon.com/docs/realtime/overview"><img alt="Neon Realtime" src="https://shieldcn.dev/badge/Neon-Realtime-black.svg?logo=neon"></a>
  <a href="https://nextjs.org"><img alt="Next.js 16" src="https://shieldcn.dev/badge/Next.js-16-black.svg?logo=nextdotjs"></a>
  <a href="https://ai-sdk.dev"><img alt="AI SDK 7" src="https://shieldcn.dev/badge/AI%20SDK-7-black.svg?logo=vercel"></a>
  <a href="https://www.typescriptlang.org"><img alt="TypeScript 5" src="https://shieldcn.dev/badge/TypeScript-5-black.svg?logo=typescript"></a>
  <a href="#multiplayer"><img alt="Multiplayer: live cursors" src="https://shieldcn.dev/badge/multiplayer-live%20cursors-black.svg?logo=lu:MousePointer2"></a>
</p>

<p align="center">
  A live, shared wall where AI builds UI components without end, in every style from shadcn to 8-bit.<br>
  Everyone watches the same stream, uses the same components and sees each other's cursors.
</p>

<p align="center">
  <a href="https://endless-ui-flame.vercel.app"><b>Open the wall</b></a> ·
  <a href="./PLAN.md">Plan</a> ·
  <a href="./docs/multiplayer-plan.md">Multiplayer design</a> ·
  <a href="./docs/spike-results.md">Measurements</a>
</p>

<p align="center">
  <img alt="A Number Input specimen in a Lo-fi cozy style, with its Preview, Code, Test UI and Copy prompt controls" src="docs/images/specimen-lofi-cozy.jpg" width="100%">
</p>
<p align="center">
  <img alt="A Resizable specimen in a Raw concrete style" src="docs/images/specimen-raw-concrete.jpg" width="49%">
  <img alt="A Command palette specimen in a Knitwear style" src="docs/images/specimen-knitwear.jpg" width="49%">
</p>
<p align="center"><sub>Three specimens from the live wall, each built by the AI in about 8–10 seconds.</sub></p>

## What you'll see

- **AI building UI, live.** Every ~12 s the AI streams a new component specimen (a calendar, a command palette, a toast stack…) in a new style: glass, brutalist, Win95 bevel, knitwear, raw concrete, and remixes of them. You watch it assemble patch by patch.
- **The AI uses what it built.** When a specimen finishes, the AI tries it through UI SDK's agent bridge: it flips the switches, picks the dates and drags the sliders. You'll see "✦ AI is trying it — Wi-Fi → off", at the same moment for everyone.
- **Multiplayer.** Flip a switch or pick a tab and everyone sees it. Everyone's cursor shows on the cards, with a generated name like "Witty Otter".
- **Take it with you.** Each card has a **Code** tab with copy-paste UI SDK code, **Copy prompt** to rebuild it with your own agent, and **Test UI**, where the agent bridge tests the specimen in your browser.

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

### Building

- **UI SDK** (`@ui-sdk/react`, `@ui-sdk/core`) is the behaviour layer of every specimen: 30+ UI SDK components (Select, Menu, Combobox, Command, Calendar, Color Picker, Tree, Toolbar, Number/Token/Time inputs, Tabs, Accordion, Alert Dialog, Toast…), skinned by our token and preset system.
- **json-render + AI SDK.** The model only emits catalog components with Zod-validated props, as JSONL patches. It never writes code or CSS.
- **UI rules** (`lib/ui-rules`). Every specimen passes shadscan-style best-practice checks before it's published:
  - WCAG 4.5:1 text contrast, fixed with the smallest in-style colour shift;
  - named icon-only buttons;
  - a cancel path on destructive dialogs.

  Unlabeled controls and heading skips are logged as advisories. The Code tab exports the fixed spec.
- **Generation only runs while someone is watching:** at most one block every ~12 s, and only for tabs that are visible and were used in the last 10 minutes. The system prompt is prompt-cached, spend is capped by a daily dollar budget, and there's a kill switch.
- **The archive.** Every other block (`ARCHIVE_EVERY`) replays a specimen the AI built earlier, for free, tagged "from the archive" on its card. The archive also keeps the wall moving when the budget runs out or the AI Gateway fails three times in a row.

### Streaming

- **Neon Realtime** streams the in-flight patches, finished specimens and shared component state to every viewer.
- If Realtime is unavailable, a CDN-cached polling fallback takes over.

### The AI uses what it built

- Each specimen carries a short interaction script. The generator advances one shared step at a time, and every tab performs it with `createAgent().act()` from `@ui-sdk/react/agent`.
- While a script plays, every other card is hidden from the bridge (`data-agent-hidden`).
- A person's change cancels the script for everyone.

### Multiplayer

- **Shared component state.** Switches, selects, tabs, sliders, dates, colours… (18 component types) are controlled UI SDK components.
  - A person's change (`details.source` is mouse, keyboard or touch) goes to `/api/state`, which checks it against the specimen's own spec.
  - Typed text stays local.
- **Live cursors.** Each tab opens a WebSocket (`upgradeWebSocket` from `@vercel/functions`).
  - Each cursor is anchored to the element under the pointer, so it lands on the same control on every screen size.
  - Cursors are sent in 10 Hz batches and shared between server instances over Postgres `LISTEN/NOTIFY`.
  - Names are generated; there are no accounts.

## Tech stack

| Layer | What we use |
|---|---|
| UI behaviour | [UI SDK](https://ui-sdk.dev) `0.1.0-beta.13` (`@ui-sdk/react`, `@ui-sdk/core`) |
| Framework | [Next.js](https://nextjs.org) 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS v4 |
| Generation | [AI SDK](https://ai-sdk.dev) 7 + [json-render](https://github.com/vercel-labs/json-render), models via Neon AI Gateway |
| Data + realtime | [Neon](https://neon.com) Postgres 18, [Neon Realtime](https://neon.com/docs/realtime/overview) live queries, Drizzle ORM |
| Presence | Vercel Functions WebSockets + Postgres `LISTEN/NOTIFY` |
| Hosting | [Vercel](https://vercel.com) (Fluid Compute, `iad1`) |

## Development

```bash
pnpm install
neon env pull -s postgres,realtime,ai-gateway   # writes .env.local
pnpm db:setup                                    # migrate + seed
pnpm dev                                         # opening the page wakes the generator
pnpm dev:presence                                # live cursors: `next dev` can't upgrade WebSockets
```

Cursors in development:
- The page connects cursors to `ws://localhost:3001/api/presence`, the `dev:presence` server, which runs the same hub code as `/api/presence`.
- Without it the wall still works, just without cursors.
- Run a second one with `PORT=3002 pnpm dev:presence` to watch cursors cross instances via Postgres.

`GENERATION_MODEL` defaults to `replay`: hand-written specimens streamed the way a model would stream them, so everything works without AI Gateway credits. Set it to a gateway model id (e.g. `claude-haiku-5-5`) to generate for real.

| Command | What it does |
|---|---|
| `pnpm test` / `RUN_DB_TESTS=1 pnpm test` | Unit tests / plus DB integration tests (they trim the feed — use a dev branch) |
| `pnpm gen:once` | Generate one specimen |
| `pnpm tsx scripts/model-bench.ts 20 <model@effort[+compact]…>` | Model bake-off on the AI Gateway: the production request, validity, speed and cost per block; review the outputs blind at `/dev/bakeoff` |
| `pnpm tsx scripts/load-test.ts 100 300 600` | Realtime subscriber load test |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-agent.ts` | Watch the AI play a script (headless Chrome) |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-multiplayer.ts` | Three browsers: presence, cursor accuracy, shared toggle, late joiner, live drag |
| `BASE=http://localhost:3000 pnpm tsx scripts/check-shared-script.ts` | Two browsers play the AI's script in step; a late tab sees the result |
| `PRESENCE_URLS=ws://…:3001/api/presence,ws://…:3002/api/presence pnpm tsx scripts/presence-load.ts 10 50 200` | Cursor load test across instances (latency, egress, reconnects) |
| `/dev/gallery`, `/dev/skins`, `/dev/agent`, `/dev/blocks` | Dev-only galleries (404 in production) |

### Troubleshooting

- **`next dev` reloads the page in a loop ("HMR hash mismatch").** The dev cache went stale, usually from running `pnpm build` while `pnpm dev` was running (both write under `.next/`). Stop the dev server, delete `.next/dev`, and start it again.

## Deploying (Vercel + Neon)

Set these environment variables on the Vercel project (see `.env.example`):

| Variable | Notes |
|---|---|
| `DATABASE_URL`, **`DATABASE_URL_UNPOOLED`** | Neon pooled and direct connections. The direct one carries cursors between instances. |
| `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET` | Neon Realtime endpoint and sealing secret (server only) |
| `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN` | Model access |
| **`GENERATOR_SECRET`** | Required in production: the hand-off and `/api/stats` refuse requests without it |
| `GENERATION_MODEL`, `GENERATION_EFFORT`, `GENERATION_CADENCE_MS` | Generation settings (model, Claude effort, spacing) |
| `DAILY_BUDGET_USD` | Daily AI spend cap in dollars, from real per-block cost. It replaces `DAILY_TOKEN_BUDGET`, which counts cached tokens at full weight. |
| `ARCHIVE_EVERY` | Replay an earlier AI build as every Nth block (default 2); `0` = only as a fallback |
| `GENERATION_FORMAT` | `compact` = fewer output tokens; only switch after the bake-off shows no drop in quality |
| `MULTIPLAYER` | Multiplayer is on by default; `off` turns the wall back to watch-only |

### Launch checklist

- [ ] **AI Gateway credits** on the Neon org (Billing page). Until then the gateway returns 403 and only `replay` works.
- [ ] Whenever a PR adds files under `drizzle/`, apply the pending migrations to production Neon (`pnpm db:migrate` with `DATABASE_URL_UNPOOLED`). Shipping the SQL in git doesn't create the tables, and a missing table (for example `block_state`) 500s the homepage.
- [ ] Run `pnpm tsx scripts/model-bench.ts 10 <candidates>` and set `GENERATION_MODEL` to the winner (< 10 s/block, > 90 % valid).
- [ ] Set `DAILY_BUDGET_USD` to what you're happy to spend per day (it replaces `DAILY_TOKEN_BUDGET`). `/api/stats` shows `costTodayUsd`.
- [ ] Apply `drizzle/0002_generator_cost.sql` (`pnpm db:migrate`). The generator also adds the column itself if it's missing.
- [ ] Set `GENERATOR_SECRET` (random, 32+ chars) in Vercel.
- [x] Restrict Realtime to your domain: `neon realtime enable --allowed-origin https://<your-domain>`.
- [x] Vercel Firewall rule: rate-limit path `/api/heartbeat` to 30 requests / 60 s per IP.
- [ ] Realtime handled ~300 concurrent viewers cleanly on the Free plan (load test). Re-run `scripts/load-test.ts` on the plan you launch on.
- [ ] After deploy: `curl -H "x-generator-secret: …" https://<domain>/api/stats`.
- [ ] Confirm cursors on a Vercel preview. Open two browsers, or run `scripts/check-multiplayer.ts` with `BASE=https://<preview>`. Also run `scripts/presence-load.ts` against `wss://<preview>/api/presence` with `ORIGIN=https://<preview>`. M6.0 was measured locally only.
- [ ] Vercel Firewall rule: rate-limit `/api/state` to 120 requests / 60 s per IP and `/api/presence` to 20 / 60 s.

Operator endpoints: `GET /api/stats` and `POST /api/generator/continue`, both with header `x-generator-secret`. Kill switch: `update generator set paused = true`; it stops archive replays too. Each block logs a structured `evt: "block"` line with its cache-read, cache-write, output and reasoning tokens and its cost in `usd`.

---

<p align="center">
  <sub>Built with <a href="https://ui-sdk.dev">UI SDK</a> and <a href="https://neon.com/docs/realtime/overview">Neon Realtime</a> · README header and badges by <a href="https://shieldcn.dev">shieldcn</a></sub>
</p>
