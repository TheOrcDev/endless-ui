# M1 spike results

Environment: Neon project `endless-ui` (Postgres 18, `aws-us-east-1`, Free plan),
`@neon/realtime` 0.2.2, measured from a laptop over the public internet.

## S1.1 — Realtime hello

`pnpm tsx scripts/spike/realtime.ts` opens two independent Realtime clients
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

## S1.4 — End-to-end live build

`scripts/spike/e2e.ts`: the replay model streams a realistic specimen
(31 patch lines, 3.5 KB final spec) through `writePatchesFromStream` into
`block_patches`, while a browser-style Realtime client (its own WebSocket,
byte-counting) compiles the patches live.

- Live-compiled spec **matches the server spec exactly**; all 31 lines arrive.
- Bytes on the wire per block, for one viewer:

| Strategy | WS bytes | Frames |
|---|---|---|
| Append patch lines, `ORDER BY block_id, seq` | 124,510 | 151 |
| Rewrite full spec on the row (31 updates) | 86,534 | 98 |
| **Append patch lines, unordered query** (client sorts by `seq`) | **15,623** | 76 |

  Ordered live queries receive replacement-style updates as rows append at the
  tail, which makes appends quadratic. **Decision: the patch query (Q2) has no
  `ORDER BY`; the client sorts by `seq`.**

- Flush interval (unordered Q2): 250 ms → 16.0 KB / 79 frames; **500 ms → 13.3 KB / 49 frames**;
  1000 ms → 11.4 KB / 28 frames. **Decision: flush every 500 ms** (still ~2 visible updates/s).

`scripts/spike/feed.ts` — the feed query (Q1, `ORDER BY id DESC LIMIT 40`) with
40 realistic blocks in the window:

| | Ordered | Unordered |
|---|---|---|
| Initial snapshot | 165 KB | 165 KB |
| One new block (insert `building` + update to `done`) | 4.9 KB | 4.7 KB |

Head inserts on Q1 are cheap, so Q1 keeps its `ORDER BY … LIMIT`.

**Per-viewer cost ≈ 18 KB per specimen** (≈ 5 KB Q1 + ≈ 13 KB Q2) plus a
~165 KB initial snapshot. At one specimen every 12 s that is ≈ 5.4 MB per
viewer-hour, so cadence is the main lever on egress.

## S1.5 — Decision: ✅ GO with Neon Realtime

- Latency (~125 ms p50) and correctness are good.
- Bandwidth is acceptable once Q2 is unordered and flushes every 500 ms.
- Open: subscriber scale (S5.3) and model speed/quality (blocked on credits).

## S3.7 — Loop + hand-off check

`scripts/loop-check.ts` against a dev server with `GENERATOR_RUN_FOR_MS=70000`
(so each invocation hands off after ~3 blocks):

- 3 invocations chained via `/api/generator/continue`; 8 blocks, all `done`.
- Start-to-start gaps: 12.6–12.9 s, **including across both hand-offs**
  (target was < 2× the 12 s cadence).
- With heartbeats stopped, the generator stopped on its own (`no-viewers`)
  ~90 s after the last heartbeat, as designed.

## S5.3 — Subscriber load test

`pnpm tsx scripts/load-test.ts 100 300 600 1000` — N independent Realtime
clients (one WebSocket each, from one laptop) on the patch stream (Q2), then
one replay block. Neon Free plan, `@neon/realtime` 0.2.2 (beta).

| Subscribers | Got live | Connect time | Received the block | First patch p50 / p95 | WS traffic for the block |
|---|---|---|---|---|---|
| 100 | 100 | 3 s | 100 | 1.29 / 1.29 s | 0.5 MB |
| 300 | 300 | 5 s | 300 | 1.18 / 1.21 s | 1.4 MB |
| 600 | 600 | 19–38 s | 87–308 | ~1.1–2.1 s | 0.4–2.4 MB |
| 1000 | 978 (45 s cap) | 45 s | 495 | 1.28 / 1.61 s | 2.2 MB |

"First patch" includes the replay model's start delay and the 500 ms flush.

Diagnosis at 600 (SDK debug logs): **0 client heartbeat timeouts** (the
laptop keeps up), but **159 `backend_overloaded`** subscription rejections
and ~3,000 server-closed connections that the SDK reconnects — documented
load-shedding behaviour. At the moment the block started, 505–535 of 600
clients were back in `connecting`.

**Verdict:** this Realtime setup serves **~300 concurrent viewers cleanly**
and sheds load somewhere between 300 and 600. Consequences:
- The polling fallback now samples status every second and falls back when
  ≥5 of the last 10 samples weren't live (handles *flapping*, not only dead
  connections), staying on polling for 60 s. `/api/feed` is CDN-cached for
  2 s, so polling viewers cost ~one query per 2 s in total.
- Before sharing widely: ask Neon about Realtime limits on paid plans, or
  re-run this test on the plan you launch on.

## S5.5 — Performance pass (Lighthouse 12, mobile, local production build)

| Change | Perf | A11y | CLS | LCP |
|---|---|---|---|---|
| Baseline (40 client-only specimens) | 67 | 90 | 0.255 | 5.1 s |
| Render newest 12 first + "Show earlier"; inert modal preview; a11y names | 80 | 93 | 0.061 | 5.1 s |
| SSR specimens (own spec renderer) | 65 | 97 | 0.349 | 4.5 s |
| + preload all specimen fonts | 73–75 | 97 | 0.13–0.16 | 5.3 s |
| + instant first scroll to the live edge | 64–80 | 97 | 0.001–0.47 | 3.8–5.3 s |

Best practices: 100 throughout. **Target ≥ 90 not met.**

Why the numbers swing: the audited tab sends a heartbeat, which wakes the
generator, so specimens build and land *during* the audit — layout and the
largest element change by design. With auto-follow disabled CLS is 0.001,
so remaining CLS comes from following the live edge as content settles.
LCP (~4–5 s, almost all render delay) is the cost of hydrating a large client
page under mobile CPU throttling.

Next steps toward 90: code-split specimen parts by component type (dynamic
import per catalog type, so a page only loads the UI SDK components on it),
move card chrome to server components, and audit with the generator paused.

## M6.0 — Multiplayer: WebSocket presence spike (2026-11-30)

Question: can live cursors run over WebSockets (Vercel `upgradeWebSocket` from
`@vercel/functions`) with Postgres `LISTEN/NOTIFY` carrying them between
server instances, without touching Neon Realtime? See
[multiplayer-plan.md](./multiplayer-plan.md) §2.

**Setup (local only):** two presence servers (`PORT=3011|3012 pnpm dev:presence`,
the same hub code as `/api/presence`) on the real Neon `aws-us-east-1` database
as their bus, and synthetic viewers spread round-robin across both
(`scripts/presence-load.ts`). Every viewer sits on the **same card** and moves
at 10 Hz. That's the worst case, since interest management can't filter
anything. A probe viewer encodes its send time in its x coordinate.

LISTEN/NOTIFY through `@neondatabase/serverless` (`Client` over WebSocket,
direct URL): 10/10 notifications delivered, **~155 ms** laptop → Neon → laptop.
That's almost all network distance. On Vercel `iad1`, next to the database, it
should be a few ms.

| Viewers | Instances | Latency p50 / p95 | Egress per viewer | Online count | Errors |
|---|---|---|---|---|---|
| 10 | 2 | 76 / 316 ms | 2.0 KB/s | 10 (exact) | 0 |
| 50 | 2 | 103 / 334 ms | 7.2 KB/s | 50 (exact) | 0 |
| 200 | 2 | 9 / 109 ms\* | 7.7 KB/s | 200 (exact) | 0 |
| 50 | 1 | 43 / 65 ms | 7.9 KB/s | 50 (exact) | 0 |

\* At 200 on one card, each viewer is sent at most 30 cursors per frame, so most
cross-instance receivers never show the probe. These samples are mostly
same-instance.

- **Same instance:** under 100 ms, bounded by the 100 ms tick.
- **Across instances:** adds one NOTIFY trip. From the laptop that's ~155 ms,
  which explains the ~330 ms p95.
- **Egress is flat at ~7–8 KB/s per viewer** from 50 viewers up, because of the
  30-cursors-per-frame cap. On a real wall people spread across cards and only
  receive cursors on cards they can see.
- **Socket rotation** (sockets closed every 20 s instead of 280 s, to force
  it): 2 min × 50 viewers → 250 reconnects, 0 errors, online count steady
  (the 4 s leave grace hides rotations).
- **10-minute soak**, 50 viewers, 2 instances, 20 s rotation: **1,450
  reconnects, 0 errors**, p50 102 / p95 343 ms, 7.2 KB/s per viewer.
- **First run found a queueing bug:** each `NOTIFY` waits for the previous one,
  and at ~155 ms per round trip, ticks piled up (p95 ~7.8 s, roster lag). The hub
  now merges ticks while a publish is in flight (newest cursor per person wins),
  and the bus drops cursors while reconnecting instead of queueing them.

**Browser checks** (`scripts/check-multiplayer.ts`, three headless Chromes at
1280/900/1024 px, local dev): 9/9 passed.

- Both tabs see each other online.
- A's cursor lands at the same relative spot on B's card (30 % × 40 % on both),
  with A's generated name.
- A toggle reaches B in **~430–650 ms**: POST → Neon → Realtime, from the laptop.
- A tab opened later loads the shared value, and flipping it back reaches everyone.
- B sees A's slider move **while A still holds it**, and the released value is
  saved.

`scripts/check-shared-script.ts`: two tabs played the AI's shared script with
**≤ 9 ms skew per step**, and a tab opened after the run showed the values the
script left, saved by reporter tabs (`set_by = 'ai'`).

**Verdict: ✅ GO (local).**

- Every local criterion passed: p50 < 150 ms, no stuck sockets over 10 minutes
  including rotations, cursors crossing instances, ≤ 20 KB/s per viewer at 50.
- Not measured yet: the same on a Vercel preview, since `upgradeWebSocket` only
  works in the Vercel runtime. That's on the README launch checklist.
- Not measured: Neon Realtime feed delivery under cursor load. Cursors never use
  Realtime, so the only shared resource is the Postgres compute (NOTIFY).

**Follow-up (2026-11-30): element anchors.** Real use showed cursors landing
up to ~100 px from the button being clicked, because each screen lays out the
same card differently. Cursors and clicks are now anchored to the element under
the pointer. With A at 1280×900 and B at 760×640, B's cursor lands **0–0.5 px**
from the spot A points at (it was 12–14 px off on the same pair of screens).
