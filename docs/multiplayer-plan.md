# Endless UI — Multiplayer plan (shared interactions + live cursors)

Status: **built** (2026-11-30) · all decisions made (§7) · measured locally (`docs/spike-results.md` § M6.0); confirm on a Vercel preview

> Goal: the wall stops being watch-only. When someone flips a toggle in a specimen,
> everyone sees it flip, and everyone sees the cursors of everyone else who is online.
> UI SDK is still the headline: the same change callbacks (`details.source`) that tell
> the AI's actions apart from a person's now also tell *your* changes apart from *theirs*.

This reverses one locked decision in `PLAN.md` §1 ("Viewers can click the generated
components, but that state stays in their own browser"). Update that row when this lands.

---

## 1. What "realtime" means here: two different kinds of data

| | Shared component state | Cursors / presence |
|---|---|---|
| Examples | switch on/off, selected tab, slider value, chosen date | pointer position, who is online, "someone is dragging" |
| Rate | rare (a few per minute per person) | high (10–20 Hz per person) |
| Late joiners need it? | **yes**: a new tab must see the current values | no: only the live position matters |
| Durable? | yes, for as long as the block is in the window | no, never stored |
| Fan-out | small | **N²**: every move goes to every viewer |

They need different transports, so the plan splits them:

- **Shared state → Neon Realtime** (a live query on a new table). It's low-frequency, needs to
  work for late joiners, and is exactly what live queries are for.
- **Cursors → WebSockets** (an ephemeral pub/sub channel), never Postgres rows. Neon Realtime only syncs query
  results. It has no broadcast or presence API (checked in `@neon/realtime` 0.2.2), so every
  cursor move would have to be a row write.

### Why not put cursors in Neon Realtime rows?

- **Writes and fan-out:** at 50 viewers × 5 Hz, that's 250 writes/s and ~12,500 row changes/s
  fanned out.
- **Lag:** even batched (one row per server instance every ~200 ms), cursors would lag about
  300–400 ms. That includes the 125 ms measured Realtime latency and the HTTP POST.
- **It competes with the feed:** the S5.3 load test already saw `backend_overloaded` at 300–600
  subscribers with *one* block every 12 s. Cursor traffic on the same pipe would push the main
  feed toward that limit sooner.

## 2. Transport decision: WebSockets for cursors (decided 2026-11-30)

**Chosen:** a Vercel WebSocket route, with Postgres `LISTEN/NOTIFY` passing cursors between server
instances.

- **Connection:** `app/api/presence/route.ts` upgrades the request with
  `experimental_upgradeWebSocket()` from `@vercel/functions`.
- **Fan-out:** each Fluid instance batches its local clients' cursors every 100 ms into one
  `NOTIFY presence, <batch>` on a direct (unpooled) Neon connection. It `LISTEN`s for the other
  instances' batches and forwards them to its own sockets.
- **Why:** no rows are written. Postgres load is about instances × 10/s, not users × 10/s.
  Presence is exact, since it's the set of open sockets. Neon Realtime's capacity stays reserved
  for the feed and shared state.
- **Risks the spike must clear:**
  - The API is experimental. Next's own docs say route-handler WebSockets don't work in general,
    so this relies on Vercel's Fluid support.
  - Connections close at `maxDuration`, so clients must reconnect without visible gaps.
  - `NOTIFY` payloads are capped at 8,000 bytes, so big batches must be split.
  - Cost: Vercel bills Active CPU (while messages are processed), not idle open connections, but
    every tick does a little work for every socket.

**Fallbacks**, only if the spike fails:

1. Batched Neon Realtime frames: one row per server instance every ~200 ms. It's laggier, but OK
   at demo scale.
2. A hosted presence service from the Vercel Marketplace. That means a new vendor and bill, and it
   needs `vercel integration discover` with a team choice (`neondatabase` or `orc13`). Ask before
   installing anything.

**Spike M6.0** builds the WebSocket path and measures it with `scripts/load-test.ts`-style
synthetic clients at 10 / 50 / 200 users, both locally and on a Vercel preview deployment:

- **GO** if all of these hold:
  - cursor latency p50 < 150 ms;
  - no stuck or dropped sockets over a 10-minute run, counting reconnects across `maxDuration`;
  - cursors from clients on different instances reach each other;
  - egress ≤ ~20 KB/s per viewer at 50 users;
  - the feed's own Realtime delivery is unchanged while cursors run.
- **NO-GO:** use fallback 1.

## 3. Shared component state (Neon Realtime)

### Data

```sql
create table block_state (
  block_id   bigint not null references blocks(id) on delete cascade, -- housekeeping already prunes blocks
  el_key     text   not null,   -- json-render element key in the spec (stable, unique per spec)
  key        text   not null,   -- 'value' | 'checked'
  value      jsonb  not null,
  set_by     text   not null,   -- public id of the person, or 'ai' (the shared script)
  primary key (block_id, el_key, key)  -- last writer wins
);
-- Live query Q3, NO ORDER BY (same lesson as Q2 in docs/spike-results.md):
select block_id, el_key, key, value, set_by from block_state;
```

Housekeeping deletes rows for blocks older than the 40-block window, and `on delete cascade` follows block pruning.

### Write path: `POST /api/state`

- Body `{ viewerId, blockId, el, key, value, script? }`. Rate-limited per IP (8/s, burst 40) and
  per viewer (4/s, burst 20) with the existing `lib/rate-limit.ts`. The client coalesces writes
  per control: 40 ms for clicks, 250 ms for drags, numbers, dates and times.
- **Validated against the block's stored spec**: the element must exist, its type must support
  that key, and the value must fit the element's props. Choices must be one of its options,
  numbers must be in range, dates must be ISO dates, colours must be hex. The model's Zod schemas
  in `lib/catalog/defs.ts` already describe these, so reuse them.
- **No free text is shared.** Text, textarea, token input, OTP and search stay local. Broadcasting
  strangers' typing to everyone is an abuse vector, and this demo has no moderation (by design).
- A plain upsert: last writer wins. Only `done` blocks accept writes. A person's write also
  cancels the block's running AI script, in the same transaction.

### Client

- `lib/state/client.tsx`: one `SharedStateStore` per page, fed by `useLiveQuery(Q3)` (plus a
  `/api/feed/live-query` renew case `"state"` and the polling fallback), and the
  `useSharedState(key, initial)` hook every shared part uses.
- `SpecTree` passes each element's `key` down through context. Today the key is used only as a
  React key, so parts can't see it.
- Specimen parts move from `defaultValue`/`defaultChecked` to controlled `value` +
  `onValueChange` (about 20 parts in `components/specimen/parts/*`). The shown value is
  `localOverride ?? shared ?? specDefault`.
  - `details.source` is a person's input (`mouse`, `keyboard`, `touch`, `pen`, `virtual`): set
    the value optimistically, then POST.
  - Anything else (`agent`, `programmatic`: the AI script, Test UI and its restore, undo) sets a
    local override only. The exception is a **reporter** tab during the AI's shared run (below).
    A newer shared row for that key clears the override.
- **The AI's script plays once, for everyone** (decision 4). The generator owns the clock. After
  a block finishes, `lib/state/script-run.ts` writes a `$script` row
  (`{status, step, n, rep}`) and advances `step` every 0.9 s. Every tab receives it through Q3
  and performs that step with `agent.act`, so all tabs show the same step at the same moment.
  Up to three recently seen viewers are named in `rep`. Their tabs POST each step's resulting
  value with `script: true`, so people who arrive later see the script's result. A person's
  change cancels the run for everyone, and pressing the card stops it in that tab at once.
- Interaction rules:
  - Commit-only components (a slider drag) write once, on commit. The live drag shows through the
    cursor channel (M6.4).
  - Open/closed, hover and focus are **never shared**. Someone else's dropdown must not pop open on
    your screen. They show as cursor activity instead.
- The Code tab and codegen are unchanged: they keep emitting spec defaults.

## 4. Live cursors and presence

### Identity

- Reuse the `viewerId` from `use-heartbeat.ts` (sessionStorage).
- Name and colour are derived from a hash of the id: a random adjective and animal, plus a
  palette colour checked against both themes. Users can't type names, so there is nothing to
  moderate.

### Coordinates

The feed has different widths and scroll positions on every screen, so viewport coordinates are
useless. Card fractions aren't enough either: the same card lays out differently on each screen
(width, height, wrapping), and a pointer on a button landed 12–100 px away on someone else's
screen. So each cursor and click is **anchored to the element under the pointer**
(`lib/presence/anchor.ts`):

- The anchor is the element's child-index path from the specimen root (or the card root for its
  chrome), a short hash of the tags on that path, and the spot inside the element in basis
  points, e.g. `s.0.2.1~k3@5000,2500`.
- Every viewer renders the same spec into the same DOM shape, so the path finds the same
  element. The cursor then lands on the same spot of it: 0–0.5 px off in
  `scripts/check-multiplayer.ts`, at 1280×900 vs 760×640.
- When the DOM differs (a popup open on one screen only), the tag hash doesn't match, and the
  card-relative position is used instead.

Wire format (`lib/presence/protocol.ts`, compact JSON):

```ts
// client → server
{ t: "c", b, x, y, a? }    // cursor over card b; x, y = card fallback (0..10000); a = element anchor; b = 0 hides it
{ t: "d", b, x, y, a? }    // pointer pressed (click ripple for everyone)
{ t: "v", ids: number[] }  // cards this tab can see (≤ 40)
{ t: "g", b, e, k, v }     // mid-drag value of element e, state key k (number or #hex)
// server → client
{ t: "hi", id }            // your public id
{ t: "f", c?, d?, g?, l? } // one 100 ms tick: cursors, presses, drags, people who left
{ t: "r", n, ids }         // who's online (count + up to 50 public ids)
```

- Send at most 15 Hz, only when the pointer moved (or the page scrolled under it).
- The server batches per 100 ms tick.
- Pointer outside any card: send `b: 0` and hide the cursor.

### Rendering (`components/feed/presence/presence.tsx`)

- An overlay layer inside each `<article data-block-id>`, so cursors scroll with the content for
  free.
- `transform` only, interpolated on `requestAnimationFrame` (lerp toward the latest sample). Snap
  instead when `prefers-reduced-motion` is set.
- Name label shown next to the arrow. The cursor fades after 6 s idle and is removed on disconnect.
- Click ripples: pointerdown sends `t: "d"` (anchored too), so others see where someone clicked.
- Off-screen people: "↑ 3 above" and "↓ 2 below" chips at the viewport edges, plus coloured dots
  next to each card's title for who's on it. The header's "N online" uses the exact presence
  count when the socket is up.
- Touch devices don't stream moves. They send taps as ripples only.
- Your own cursor is never drawn. Hidden tabs stop sending (`visibilitychange`).

### Cost controls (the N² problem)

- **Interest management**: each client sends the ids of cards it can see (IntersectionObserver).
  The server forwards only cursors on those cards.
- Hard caps: draw at most 20 cursors per card, and send each viewer at most 30 cursors per frame.
  People already on screen keep updating, and newcomers fill free slots.
- Slow bus: while one `NOTIFY` is in flight, later ticks merge (newest position per person
  wins), so a slow or distant database adds latency instead of a growing queue.
- `MULTIPLAYER=off` env kill switch: the feed falls back to today's watch-only behaviour.
- The socket is optional. If it fails, there are no cursors, and the feed and shared state keep
  working.

## 5. Milestones

- [x] **M6.0 WebSocket spike** (§2). Output: `docs/spike-results.md` § M6.0 — GO (local).
- [x] **M6.1 Identity + presence.** Names/colours, socket connect/reconnect with jitter and
  `maxDuration` roll-over, online list, exact viewer count in the header.
  *Done when:* two tabs see each other join and leave within 1 s.
- [x] **M6.2 Live cursors.** Card-anchored coordinates, overlay, interpolation, ripples, off-screen
  chips, interest management, caps.
  *Done when:* `scripts/two-viewers.ts` (extended) moves a mouse in browser A and browser B draws
  it on the same card at a different viewport width.
- [x] **M6.3 Shared component state.** Migration (`pnpm db:generate`), `/api/state` with
  spec-based validation, Q3 live query and renew, controlled parts, AI-script interplay.
  *Done when:* toggling in A shows in B in under 500 ms, and a third tab opened later loads the
  same values.
- [x] **M6.4 Live drag echo (optional).** Mid-drag slider and colour picker values go over the
  presence socket (`t: "g"`) and show for 1.2 s. The settled value is saved through `/api/state`.
- [x] **M6.5 Guards + polish.** Rate limits, origin check, kill switch, a11y (cursor overlay
  `aria-hidden`, people-on-card text for screen readers, no focus stealing), touch sends taps
  only. Cursors are absolutely positioned, so they add no CLS. *Not done: a Lighthouse re-run.*
- [x] **M6.6 Load test.** `scripts/presence-load.ts`: 10/50/200 synthetic users across two
  instances, rotation, and a 10-minute soak. Cursors never touch Neon Realtime, so the feed's live
  queries only share the Postgres compute (NOTIFY). *Not measured: feed delivery under cursor load.*

## 6. Tests

- Unit (vitest): state validation per catalog type (accept/reject), coordinate mapping
  round-trips, name/colour hashing stability, the `localOverride ?? shared ?? default` merge,
  cursor batch encode/decode.
- Integration (`*.int.test.ts`): `/api/state` upsert/last-writer-wins, cascade on block prune.
- Browser checks (puppeteer, existing `scripts/` style): two/three viewers for cursors and shared
  state, and the AI script interrupted by a remote change.

## 7. Decisions

1. **Cursor transport:** WebSockets + Postgres `LISTEN/NOTIFY` (§2). Decided 2026-11-30.
2. **Shared text:** no. Free text stays in each viewer's browser.
3. **Names:** generated only (adjective + animal + colour, derived from the viewer id).
4. **AI script vs people:** **play once, shared**, driven by the generator (§3).
5. **Spike scope:** local only for now (two local presence servers on the real Neon bus). The
   Vercel preview run is a launch checklist item in README.
