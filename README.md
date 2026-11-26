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
