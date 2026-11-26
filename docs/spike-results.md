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
