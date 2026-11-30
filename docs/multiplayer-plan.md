# Endless UI — Multiplayer plan (shared interactions + live cursors)

Status: **draft, not started** · 2026-11-30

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
- **Cursors → an ephemeral pub/sub channel**, never Postgres rows. Neon Realtime only syncs query
  results. It has no broadcast or presence API (checked in `@neon/realtime` 0.2.2), so every
  cursor move would have to be a row write.

### Why not put cursors in Neon Realtime rows?

At 50 viewers × 5 Hz that is 250 writes/s and ~12,500 row changes/s fanned out. The S5.3 load
test already saw `backend_overloaded` at 300–600 subscribers with *one* block every 12 s. Cursors
would hit that ceiling at a few dozen users, and egress would grow N².

## 2. Transport decision (spike first, like M1)

| Option | How | Pros | Cons |
|---|---|---|---|
| **B. Vercel WebSocket + Postgres LISTEN/NOTIFY** (recommended to spike) | `app/api/presence/route.ts` upgrades with `experimental_upgradeWebSocket()` from `@vercel/functions`. Each Fluid instance batches its local clients' cursors every 100 ms into one `NOTIFY presence, <batch>` on a direct (unpooled) Neon connection and `LISTEN`s for other instances' batches. | Keeps the story "UI SDK + Neon". No rows are written. Postgres load is about instances × 10/s, not users × 10/s. Presence is exact (open sockets). | Experimental API. Next's own docs say route-handler WebSockets don't work in general, so this depends on Vercel's Fluid support. Connections close at `maxDuration`, so clients must reconnect. Held connections bill provisioned memory. |
| C. Hosted presence service (from Vercel Marketplace) | Provider SDK with built-in presence and cursors | Fastest to build, battle-tested, handles scale | New vendor and bill, and it dilutes the "Built with Neon Realtime" footer. Must go through `vercel integration discover` first: discovery needs you to pick the Vercel team (`neondatabase` or `orc13`). |
| A. Neon Realtime rows (UNLOGGED `cursors` table, 2–4 Hz) | Upsert one row per viewer, live query on the table | Zero new infra | Doesn't scale (see above). Choppy at low Hz. Live queries can't use `now()`, so stale rows need a sweeper. Only OK as a ≤10-user demo. |

**Spike M6.0** builds B, plus A as a baseline, and measures them with `scripts/load-test.ts`-style
synthetic clients at 10 / 50 / 200 users:

- GO for B if cursor latency is under 150 ms at p50, there are no dropped sockets over a 10-minute
  run (reconnects across `maxDuration` included), and egress is ≤ ~20 KB/s per viewer at 50 users.
- If B fails, fall back to C (ask before installing anything).

## 3. Shared component state (Neon Realtime)

### Data

```sql
create table block_state (
  block_id   bigint not null references blocks(id) on delete cascade, -- housekeeping already prunes blocks
  el_key     text   not null,   -- json-render element key in the spec (stable, unique per spec)
  key        text   not null,   -- 'value' | 'checked'
  value      jsonb  not null,
  rev        bigint not null,   -- server-assigned, monotonic (sequence): last writer wins
  primary key (block_id, el_key, key)
);
-- Live query Q3, NO ORDER BY (same lesson as Q2 in docs/spike-results.md):
select block_id, el_key, key, value, rev from block_state;
```

Housekeeping limits Q3 to the rolling window, because `on delete cascade` follows block pruning.

### Write path: `POST /api/state`

- Body `{ viewerId, blockId, elKey, key, value }`. Rate-limited per viewer and IP with the
  existing `lib/rate-limit.ts` (about 5/s, burst 10).
- **Validated against the block's stored spec**: the element must exist, its type must support
  that key, and the value must fit the element's props. Choices must be one of its options,
  numbers must be in range, dates must be ISO dates, colours must be hex. The model's Zod schemas
  in `lib/catalog/defs.ts` already describe these, so reuse them.
- **No free text is shared.** Text, textarea, token input, OTP and search stay local. Broadcasting
  strangers' typing to everyone is an abuse vector, and this demo has no moderation (by design).
- Upsert with `rev = nextval(...)`. Only `done` blocks accept writes.

### Client

- `components/feed/shared-state.tsx`: a `BlockStateProvider` per card, fed by
  `useLiveQuery(Q3)`, plus a `/api/feed/live-query` renew case `"state"`.
- `SpecTree` passes each element's `key` down through context. Today the key is used only as a
  React key, so parts can't see it.
- Specimen parts move from `defaultValue`/`defaultChecked` to controlled `value` +
  `onValueChange` (about 20 parts in `components/specimen/parts/*`). The shown value is
  `localOverride ?? shared ?? specDefault`.
  - `details.source` is a person's input (pointer/keyboard): set the value optimistically, then POST.
  - `details.source === "agent"` (the AI script player): set the local override only and **don't
    write**. Every tab plays the script locally, so N tabs writing the same steps would be wasteful.
    A shared row arriving for that key clears the override.
- Interaction rules:
  - A remote change to a specimen that's mid-script cancels the local script for that card, the
    same way local interaction does today.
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
useless. Anchor each cursor to a card:

```ts
type Cursor = { b: number /* blockId */; x: number /* 0..1 of card width */; y: number /* 0..1 of card height */; a?: "down" | "drag" };
```

- Quantize to uint16 and send at most 15 Hz, only when the pointer moved.
- The server batches per 100 ms tick.
- Pointer outside any card: send `b: 0` and hide the cursor.
- v2: anchor to the element under the pointer (`el_key` + offset) so it lands exactly on the same
  control when layouts differ.

### Rendering (`components/feed/cursors.tsx`)

- An overlay layer inside each `<article data-block-id>`, so cursors scroll with the content for
  free.
- `transform` only, interpolated on `requestAnimationFrame` (lerp toward the latest sample). Snap
  instead when `prefers-reduced-motion` is set.
- Name label shown next to the arrow. The cursor fades after 5 s idle and is removed on disconnect.
- Click ripples: pointerdown broadcasts `a: "down"` so others see where someone clicked.
- Off-screen people: "↑ 3 above" and "↓ 2 below" chips at the viewport edges. Avatar stack in each
  card header and in `live-header.tsx`, which replaces the heartbeat count with exact presence.
- Touch devices don't stream moves. They send taps as ripples only.
- Your own cursor is never drawn. Hidden tabs stop sending (`visibilitychange`).

### Cost controls (the N² problem)

- **Interest management**: each client sends the ids of cards it can see (IntersectionObserver).
  The server forwards only cursors on those cards.
- Hard caps: draw at most 20 cursors per card and send at most 50 cursors per frame.
- `MULTIPLAYER=off` env kill switch: the feed falls back to today's watch-only behaviour.
- The socket is optional. If it fails, there are no cursors, and the feed and shared state keep
  working.

## 5. Milestones

- [ ] **M6.0 Transport spike** (§2). Output: `docs/spike-results.md` section and a GO/NO-GO.
- [ ] **M6.1 Identity + presence.** Names/colours, socket connect/reconnect with jitter and
  `maxDuration` roll-over, online list, exact viewer count in the header.
  *Done when:* two tabs see each other join and leave within 1 s.
- [ ] **M6.2 Live cursors.** Card-anchored coordinates, overlay, interpolation, ripples, off-screen
  chips, interest management, caps.
  *Done when:* `scripts/two-viewers.ts` (extended) moves a mouse in browser A and browser B draws
  it on the same card at a different viewport width.
- [ ] **M6.3 Shared component state.** Migration (`pnpm db:generate`), `/api/state` with
  spec-based validation, Q3 live query and renew, controlled parts, AI-script interplay.
  *Done when:* toggling in A shows in B in under 500 ms, and a third tab opened later loads the
  same values.
- [ ] **M6.4 Live drag echo (optional).** Mid-drag slider, colour picker and calendar values ride
  on cursor frames (`a: "drag"`, value preview) and aren't persisted until commit.
- [ ] **M6.5 Guards + polish.** Rate limits, kill switch, a11y (cursor overlay `aria-hidden`, no
  focus stealing), mobile pass, Lighthouse re-check. Cursors must not add CLS.
- [ ] **M6.6 Load test.** 50/200 synthetic users moving cursors while blocks generate, to confirm
  egress and that the feed's own live queries don't degrade.

## 6. Tests

- Unit (vitest): state validation per catalog type (accept/reject), coordinate mapping
  round-trips, name/colour hashing stability, the `localOverride ?? shared ?? default` merge,
  cursor batch encode/decode.
- Integration (`*.int.test.ts`): `/api/state` upsert/last-writer-wins, cascade on block prune.
- Browser checks (puppeteer, existing `scripts/` style): two/three viewers for cursors and shared
  state, and the AI script interrupted by a remote change.

## 7. Open decisions (need an answer before M6.1)

1. **Cursor transport:** spike B (Vercel WebSocket + Postgres NOTIFY), or go straight to a hosted
   presence provider (C)?
2. **Shared text?** The plan says no (abuse risk without moderation). Confirm.
3. **Names:** random generated only (plan), or let people set a name?
4. **AI script vs people:** should the AI's script play once and be *shared* (server-driven, same
   timing for everyone), or stay local per tab as today (plan)?
