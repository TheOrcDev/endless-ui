# Launch readiness — investigation and fix plan

Checked 2026-12-07, the day before launch, against production
(`https://endless-ui-flame.vercel.app`, Vercel team **OrcDev, Pro plan**, region `iad1`).

**Verdict:** everything works in production today. Two things can stop or break the wall under
launch traffic, and both need a decision from whoever owns the accounts: the **token budget** (P0-1)
and the **production Neon plan** (P0-2). The rest is hardening.

---

## 1. What I verified in production

| Area | Result |
|---|---|
| Pages and routes | Homepage, `/api/health`, `/api/feed`, OG image: 200. `/dev/*` and `/api/dev/stream`: 404. `/api/stats` and `/api/generator/continue`: 401 without the secret. `/api/state` validates input. |
| Homepage speed | Warm: TTFB 0.25–0.35 s, total 0.7–0.9 s. The first request after idle took 4.5 s (cold start). A burst of 60 requests, 20 concurrent: all 200, TTFB p95 0.29 s, total p95 1.9 s. |
| Caching | The static shell is CDN-cached. Sealed live queries are fresh on every request (two fetches carried different tokens). The `/api/feed` polling fallback is CDN-cached (MISS, then HIT/STALE). |
| Browser | Desktop 1280 and mobile 390: no console errors, failed requests or 4xx/5xx. No horizontal overflow. The feed goes live in 1.5–2.5 s. |
| Cursors on real Vercel | The WebSocket upgrade works (opens in ~380 ms). A foreign origin gets 403. **200 sockets from one machine all opened, and all agreed on a roster of 200**, so the Postgres `LISTEN/NOTIFY` bus works across instances (`DATABASE_URL_UNPOOLED` is set). 50 moving viewers: p50 209 ms / p95 267 ms from Europe, 9.5 KB/s per viewer, no errors. |
| Cursor accuracy | 0.0 px off on the control the other person points at (1280×900 vs 760×640). |
| Shared state | A toggle reached the other browser in **300 ms**. A tab opened later loads it. |
| Shared AI script | Two tabs played the same steps within 5–12 ms of each other. A tab opened after the run showed the script's result (3 sliders). |
| Realtime capacity | See the table below. |
| Security config | Neon Realtime rejects other origins (403), so the "restrict Realtime" checklist item is **done**. The Vercel Firewall rule "Rate limit heartbeat" (30 / 60 s per IP) is active. |
| Env vars | All ten required variables are set for Production. |

**Realtime load test on production.** Each synthetic viewer subscribes to all three live queries, as
a browser does, using the public sealed-query endpoint:

| Viewers | Went live | Still live after the hold | Got the new block | Delivery spread (p95 − p50) | Realtime error codes |
|---|---|---|---|---|---|
| 100 | 100 | 100 | 100 | 7 ms | none |
| 300 | 300 | 300 | 300 | 18 ms | none |
| 600 | 600 | 600 | 600 | 18 ms | none |
| 1000 | 1000 | 1000 | 1000 | 12 ms | **1 × `resource_exhausted`** |

Connect time p95 was 5–16 s at the larger sizes. That's my laptop opening hundreds of sockets at
once, not what one viewer sees. **The ceiling is a little above ~1,000 concurrent viewers.** Beyond
it, the polling fallback has to carry the extra people (P1-3).

## 2. What I couldn't check (owner access needed)

- **The production Neon project isn't visible to my login.** Its Realtime endpoint is
  `ep-falling-surf-bc1dmzqq`; the `endless-ui` project in the "Uros" org is the *dev* database. So
  the production plan, compute size, autoscaling, egress allowance and connection limit are
  unknown.
- **Token usage and the budget value.** `/api/stats` needs `GENERATOR_SECRET`, and the env values
  are hidden.
- **Error history.** Pro keeps runtime logs only briefly; only the last ~12 h could be queried, and
  they held 2 lines.

---

## 3. The plan

Priorities: **P0** before launch, **P1** before launch if possible (otherwise first thing on launch
day), **P2** after launch.

### P0-1 — The token budget will probably stop the wall within about an hour of launch

**Why:**
- A block costs about **5–6k tokens**: the system prompt is 15.6k characters (~4k tokens), plus the
  brief, plus ~2.4k characters of spec as output.
- Builds take ~10 s against a 12 s cadence, so generation runs almost nonstop while anyone watches:
  about **300 blocks/hour ≈ 1.6M tokens/hour**.
- The code's default and `.env.example` use `DAILY_TOKEN_BUDGET=2000000`. If production uses that,
  generation stops after about **75 minutes**.
- When the budget runs out (or the AI Gateway errors), nothing falls back: the wall freezes on
  "Waking up the generator…".

**Update 2026-12-11:** production generates with **Claude Opus 5.5** and no prompt caching, about
$15 per hour of generation. The cost cuts are in [`generation-cost-plan.md`](./generation-cost-plan.md).

**Fix:**
1. **Owner:** run `curl -H "x-generator-secret: …" https://endless-ui-flame.vercel.app/api/stats`
   to read today's real tokens per block and the current budget.
2. **Owner:** set `DAILY_BUDGET_USD` for launch day (it replaces `DAILY_TOKEN_BUDGET`). With
   caching and the archive mix, it costs roughly $5 per hour of generation on Opus 5.5. Confirm the
   Neon AI Gateway credits cover that.
   - Lever: `GENERATION_CADENCE_MS=20000` cuts spend by about 40% and still looks live.
3. **Code — done (2026-12-11):** when the budget is exhausted, or the gateway fails 3 times in a
   row, keep the wall moving with free replays from the archive instead of stopping. Each replayed
   card says "from the archive".
   - Files: `lib/generator/loop.ts`, `lib/generator/archive.ts`, `lib/generator/generate-block.ts`,
     with unit tests.

### P0-2 — Confirm and size the production Neon project

**Why:**
- Everything live runs through it: Realtime, page reads, heartbeats, shared state, and the cursor
  bus.
- Measured Realtime traffic is about **1 KB/s per viewer**, roughly **3.7 GB per hour per 1,000
  viewers**. A Free-plan transfer allowance would run out within the first hours.
- The first `resource_exhausted` appeared at 1,000 viewers.

**Fix (owner of the production Neon project):**
1. Confirm it's on a paid plan (Launch or Scale) with enough data transfer for launch.
2. Set compute to at least **1–2 CU** fixed or autoscaling, with **scale-to-zero off** for launch
   week. Each Vercel instance also holds one direct `LISTEN` connection, so small computes' connection
   limits matter.
3. Ask Neon (Realtime team) what the per-project concurrent-subscriber limit is on that plan,
   mentioning `resource_exhausted` at ~1,000 viewers × 3 subscriptions. Ask whether it can be raised
   for the launch window.

### P1-1 — Cap shared-state write fan-out

**Why:**
- Every accepted `/api/state` write changes a Q3 row, and Realtime sends that to **every** viewer.
- The limits today are per IP (8/s) and per viewer (4/s); there's no global cap.
- A few hundred people flicking switches at once could put tens of thousands of messages per second
  on Realtime and push it toward its ceiling.

**Fix:**
- Server-side, accept at most one write per control per ~150 ms; within that window, last writer
  wins.
- Add a per-instance global budget, for example 30 writes/s, returning 429 above it. The client
  already falls back to the shared value when a write is refused.
- Files: `app/api/state/route.ts`, `lib/state/store.ts`. Add tests.

### P1-2 — Loosen the per-IP limits for shared IPs

**Why:**
- `/api/presence` allows 12 new sockets per IP per instance, refilling at **1 every 5 s**.
- Repeated test runs from one IP got 429s; that's why my 120- and 200-viewer load runs hung.
- Offices, classrooms, conference Wi-Fi and mobile carriers put many people behind one IP, and
  socket rotation every ~280 s adds connections. The heartbeat firewall rule (30 / 60 s per IP) also
  stops counting after ~22 tabs behind one IP.

**Fix:**
- Raise the presence limiter to about 60 burst, 1/s, in `app/api/presence/route.ts`.
- Raise the heartbeat firewall rule to about 120 / 60 s.
- Rely on the new firewall rules (P1-4) for real floods.

### P1-3 — Prove the fallback above the Realtime ceiling

**Why:** past ~1,000 viewers, Realtime sheds load. The polling fallback (CDN-cached `/api/feed`
every 3 s) was built for this, but it has never run under real shedding in production.

**Fix:**
1. Rehearse it with an easy trigger: block the Realtime host in DevTools and confirm the page
   switches to "live (polling)" and keeps updating. Do this on both desktop and mobile.
2. Optional code change: past a soft limit, start new viewers in polling mode instead of opening a
   Realtime socket. The polling fallback is cheap: the CDN handles about one request every 2 s in
   total. That keeps Realtime under its ceiling for the first ~1,000 viewers.

### P1-4 — Add the missing firewall rules

Vercel Firewall (from the README checklist, still open):
- `/api/state`: 120 / 60 s per IP.
- `/api/presence`: 60 / 60 s per IP.

Keep the heartbeat rule.

### P1-5 — Launch-day monitoring and kill switches (runbook)

**Why:** runtime logs are only kept for hours, and nobody is alerted on errors.

**Fix:**
1. Add a log drain, or turn on Vercel Observability for 5xx and function errors on `/`,
   `/api/heartbeat`, `/api/state` and `/api/presence`.
2. Have these ready:
   - `MULTIPLAYER=off` + redeploy: back to watch-only, no cursors and no shared writes.
   - `update generator set paused = true`: stop the AI.
   - Vercel **Attack Mode**.
   - `/api/stats` every hour for token spend.
3. Bookmark the Neon dashboard (compute, connections, data transfer) for the production project.

### P2-1 — Fewer database reads per page view

Every page view reads 40 full specs (~165 KB) from Postgres. It's fine at the tested load
(p95 1.9 s with 20 concurrent). On a viral spike, cache the initial rows for ~2 s (for example
`"use cache"` with a short `cacheLife`) and keep sealing tokens per request.

### P2-2 — Presence hub CPU at large fan-out

Each socket scans every cursor tuple in every tick. Group each tick's tuples by card, so a socket
only looks at the cards it can see. That matters once a single instance holds hundreds of sockets
(`lib/presence/hub.ts`, with unit tests).

### P2-3 — Fix the test tooling found during this check

- `scripts/presence-load.ts` hangs forever when a socket is refused (HTTP 429 is never handled).
  Count it and move on.
- `scripts/check-multiplayer.ts` has two checks that fail against production for the wrong
  reasons:
  - the card-fraction check is meaningless since cursors became element-anchored;
  - the name check reads a dev-only debug handle.
- Update the README launch checklist: Realtime origin restriction and the heartbeat rule are done.

---

## 4. Suggested order for tomorrow

1. **Owner, ~30 min:** P0-1 steps 1–2 (read stats, set the budget, check credits) and P0-2 (Neon
   plan, compute, ask about limits).
2. **Code, ~half a day, one PR:**
   - P0-1 step 3: replay fallback;
   - P1-1: write fan-out cap;
   - P1-2: limits;
   - P2-3: tooling.

   Then deploy and re-run the production checks:
   - `scripts/check-multiplayer.ts` and `scripts/check-shared-script.ts` with
     `BASE=https://endless-ui-flame.vercel.app`;
   - the Realtime load test at 300 viewers.
3. **Vercel dashboard, ~10 min:** P1-4 rules, P1-2 heartbeat rule, P1-5 monitoring.
4. **Before going live:** P1-3 fallback rehearsal, and a warm-up visit so the first visitors don't
   hit a cold start.
5. **After launch:** P2-1 and P2-2.
