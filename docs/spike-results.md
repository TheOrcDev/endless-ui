# M1 spike results

Environment: Neon project `endless-ui` (Postgres 18, `aws-us-east-1`, Free plan),
`@neon/realtime` 0.2.2, measured from a laptop over the public internet.

## S1.1 — Realtime hello

`pnpm tsx scripts/spike-realtime.ts` opens two independent Realtime clients
(separate WebSockets) on the real feed query (Q1, finished blocks), inserts 8
rows over HTTP, and records when each subscriber sees each row.

| Metric | Result |
|---|---|
| Time until both subscribers are `live` | ~2.1 s (cold) |
| Insert → delivery, p50 (includes the HTTP insert round trip) | **~125 ms** |
| Insert → delivery, first round (warm-up) | ~545 ms |
| Spread between the two subscribers | ≤ 2 ms |

Notes:
- `int8` (`bigserial`) arrives as a string by default; `lib/realtime/parsers.ts`
  maps it to `number` so live rows match Drizzle's SSR rows.
- Direct (trusted) subscriptions from Node need the `ws` package.

**Verdict:** latency is well under the 1 s target.

## S1.2 — AI Gateway hello: ⛔ blocked

A probe through `@neon/ai-sdk-provider` returns **403 "AI Gateway is not enabled
on this account's current plan"**. The org needs AI Gateway credits (card +
credits on the Neon Billing page). Until then, every pipeline step runs against a
**replay model** (`lib/ai/replay-model.ts`): an AI SDK `MockLanguageModelV4`
that streams pre-written specs as JSONL deltas with realistic pacing. Swapping
to a real model is a `GENERATION_MODEL` change.

To finish S1.2 once credits exist: run `pnpm tsx scripts/model-bench.ts`
(added in S5.2) for time-to-first-token and tokens/s per candidate model.

## S1.3 — json-render hello

`/dev/stream` (dev only) posts to `/api/dev/stream`, which runs `streamText`
with the replay model; `useUIStream` compiles the JSONL patches and `<Renderer>`
draws the card while it streams. Verified headlessly in Chrome
(`scripts/shot.ts`): 5 patch lines → rendered Card + Text + 2 Buttons.

Finding: the default `catalog.prompt()` is ~15.6k chars (~4k tokens) and
documents state/repeat/actions we don't use. S3.2 should write a tighter
system prompt (or a custom `promptTemplate`) to cut input tokens.
