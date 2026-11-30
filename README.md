# Endless UI

A live, shared wall where AI builds UI components without end — shadcn, glass,
8-bit, retro, brutalist and every style in between — **built with
[UI SDK](https://ui-sdk.dev)**. Every visitor watches the same stream in real
time, and after each specimen is built **the AI uses it**: it flips the
switches, picks the dates and types into the fields through UI SDK's agent
bridge, live in every viewer's browser.

See [PLAN.md](./PLAN.md) for the full plan and [docs/spike-results.md](./docs/spike-results.md)
for every measurement (latency, bandwidth, load test, Lighthouse).

## How it works

```
viewer tabs ── heartbeat ──▶ /api/heartbeat ── wakes ──▶ generator (one at a time, DB lease)
     ▲                                                     │ AI SDK streamText → JSONL patches
     │                                                     ▼
     └──── Neon Realtime live queries ◀──────────── Neon Postgres (blocks, block_patches)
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
- **Neon Realtime** streams the in-flight patches and finished specimens to every
  viewer; a CDN-cached polling fallback takes over if Realtime is unavailable.
- **Generation only runs while someone is watching**, at most one block every
  ~12 s, with a daily token budget and a kill switch.

## Development

```bash
pnpm install
neon env pull -s postgres,realtime,ai-gateway   # writes .env.local
pnpm db:setup                                    # migrate + seed
pnpm dev                                          # opening the page wakes the generator
```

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
it), `GENERATION_MODEL`, `DAILY_TOKEN_BUDGET`, `GENERATION_CADENCE_MS`.

### Launch checklist

- [ ] **AI Gateway credits** on the Neon org (Billing page) — until then the gateway returns 403 and only `replay` works.
- [ ] Run `pnpm tsx scripts/model-bench.ts 10 <candidates>` and set `GENERATION_MODEL` to the winner (< 10 s/block, > 90 % valid).
- [ ] Set `DAILY_TOKEN_BUDGET` to what you're happy to spend per day.
- [ ] Set `GENERATOR_SECRET` (random, 32+ chars) in Vercel.
- [ ] Restrict Realtime to your domain: `neon realtime enable --allowed-origin https://<your-domain>` (it's `*` today).
- [ ] Vercel Firewall rule: rate-limit path `/api/heartbeat` to 30 requests / 60 s per IP.
- [ ] Realtime handled ~300 concurrent viewers cleanly on the Free plan (load test); re-run `scripts/load-test.ts` on the plan you launch on.
- [ ] After deploy: `curl -H "x-generator-secret: …" https://<domain>/api/stats`.

Operator endpoints: `GET /api/stats` and `POST /api/generator/continue`, both
with header `x-generator-secret`. Kill switch: `update generator set paused = true`.
