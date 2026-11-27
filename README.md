# Endless UI

A live, shared wall where AI builds UI components without end — shadcn, glass,
8-bit, retro, brutalist and every style in between. Every visitor watches the
same stream in real time.

See [PLAN.md](./PLAN.md) for the architecture and delivery plan.

## Stack

- Next.js 16 (App Router) on Vercel
- shadcn/ui + Radix + Tailwind CSS v4
- AI SDK + json-render for constrained generative UI
- Neon Postgres 18 + Neon Realtime (live SQL queries)
- Neon AI Gateway for model access

## Development

```bash
pnpm install
pnpm dev
```

### Troubleshooting

- **`next dev` reloads the page in a loop ("HMR hash mismatch")**: the dev cache
  went stale, usually from running `pnpm build` while `pnpm dev` was running
  (both write under `.next/`). Stop the dev server, delete `.next/dev`, start again.

## Deploying (Vercel + Neon)

Set these environment variables on the Vercel project (see `.env.example`):
`DATABASE_URL`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`,
`NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`, **`GENERATOR_SECRET`**
(required in production — the hand-off and `/api/stats` refuse requests without
it), `GENERATION_MODEL` (`replay` until the gateway has credits),
`DAILY_TOKEN_BUDGET`, `GENERATION_CADENCE_MS`.

Then in Neon, allow your domain for Realtime:
`neon realtime enable --allowed-origin https://<your-domain>` (it's `*` today).

Recommended Vercel Firewall rule (Project → Firewall → Add rule):
**Rate limit** requests where *path equals* `/api/heartbeat`, **30 requests /
60 s per IP**, action *Too Many Requests*. The app also limits per instance.

Operator endpoints: `GET /api/stats` and `POST /api/generator/continue`, both
with header `x-generator-secret`. Kill switch: `update generator set paused = true`.
