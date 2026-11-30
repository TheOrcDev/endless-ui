# Endless UI — Plan

> A live, shared wall where AI builds UI components without end, in every style
> imaginable (shadcn, glass, 8-bit, retro, brutalist, …). Everyone watches the
> same stream in real time. It's a demo of what "endless UI building" looks like.

Status: **built — launch steps remaining (see README checklist)** · Last updated: 2026-11-30 (multiplayer: [docs/multiplayer-plan.md](./docs/multiplayer-plan.md))

> **First priority: show the power of [UI SDK](https://ui-sdk.dev)** (`@ui-sdk/react` + `@ui-sdk/core`,
> Vercel's library of 50+ headless behaviours and components). Every specimen is built from UI SDK
> components, styled by our skin system, and — via UI SDK's agent bridge — the AI not only *builds*
> each component but also *uses* it live in front of every viewer. Plan sections and milestones
> below are ordered around that.

**Inspiration:** [ui-feed.dev](https://ui-feed.dev), a scrollable feed of interactive components
(switches, calendars, colour pickers) that you can try in place, each with a copyable prompt. We borrow
the *feed of live, try-it specimens + copy prompt* idea. What's different here: the AI generates
the feed continuously, everyone watches the same stream, and styles range far beyond one design system.
We take the concept only, not its visual design. (The site was blocked from the planning
machine's network, so its details are based on a public description; check them by hand.)

---

## 1. Product decisions (locked)

| Decision | Choice |
|---|---|
| Audience model | **One shared stream.** Every visitor sees the same components being built at the same moment. |
| Interaction | **Multiplayer, no steering** (changed 2026-11-30). No prompts, votes, or accounts. When someone flips a toggle or picks a tab in a specimen, everyone sees it (shared component state), and everyone sees the live cursors of everyone online. Free text stays in each viewer's own browser. See [docs/multiplayer-plan.md](./docs/multiplayer-plan.md). |
| Content | **Component specimens**: dropdowns, buttons, toggles, sliders, tabs, inputs, cards, … |
| Style range | Starts from shadcn and spreads in every direction: glass, retro, 8-bit, brutalism, Y2K, terminal, neumorphism, vaporwave, Win95 bevel, paper, clay, and AI-invented remixes. |
| Flow | Top to bottom. New specimens appear at the bottom and the page follows them. |
| History | **Short rolling window** of about the last 40 specimens on the page and about 100 kept in the database. Older ones are deleted. |
| Purpose | A demo or experiment, not a product landing page. |

## 2. Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router, TypeScript) | Hosted on Vercel, region `iad1` |
| **UI behaviours** | **UI SDK — `@ui-sdk/react` + `@ui-sdk/core` (beta)** | **The headline technology.** Unstyled, accessible components (no providers, no portals) give every specimen its behaviour; the AI only picks the look ("skin"). The agent bridge (`@ui-sdk/react/agent`) lets the AI operate what it built. Replaces Radix. |
| Styling | Tailwind v4 + our skin CSS (tokens, presets, fonts) | shadcn kept only for the app chrome (outside specimens) |
| Generative UI | `ai` (AI SDK) + `@json-render/core` + `@json-render/react` | The model streams JSONL patches and is limited to our catalog. Pin versions because it's pre-1.0. |
| Models | Neon AI Gateway via `@neon/ai-sdk-provider` | Env: `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL`. Branch-scoped. |
| Database | Neon Postgres **18**, region **`aws-us-east-1`** | Postgres 18 is required for Realtime. Use a fresh project dedicated to this. |
| ORM | Drizzle | Realtime has a Drizzle adapter (`@neon/realtime-drizzle`) |
| Realtime | Neon Realtime (beta): `@neon/realtime/server`, `@neon/realtime/client`, `@neon/realtime-react` | Live SQL queries sealed on the server and read with `useLiveQuery` |

## 3. Architecture

```
 viewer tabs (N)                         Vercel (Next.js)                       Neon
 ───────────────                         ────────────────                       ────
 GET /  ───────────────────────────────▶ SSR: last 40 done blocks ───────────▶ Postgres 18
        ◀─────────────────────────────── + sealed live queries
 useLiveQuery(done blocks)  ◀═══════════════════════════════════════════════  Realtime
 useLiveQuery(building patches) ◀════════════════════════════════════════════ (delta sync)

 POST /api/heartbeat (every ~45s) ─────▶ upsert viewer; if generator lease is
                                         free → claim → after(): runLoop()
                                                     │
                                                     ▼
                                         runLoop(): while viewers && budget && time:
                                           pick (component, style) from deck
                                           streamText → Neon AI Gateway ─────▶ AI Gateway
                                           JSONL patches → batch INSERT ──────▶ block_patches
                                           finalize + validate → UPDATE ──────▶ blocks
                                           wait for cadence (~12s)
                                         near maxDuration → POST
                                           /api/generator/continue (secret) → hand-off
```

### Key principles

1. **Generation is separate from viewing.** There is one generator worldwide, and viewers only subscribe. AI cost never grows with traffic.
2. **Generation runs only while someone is watching.** Viewer heartbeats keep it running. With no viewers there are no AI calls, and Neon can scale to zero.
3. **The generation rate has a global cap**: at most one block every ~12 s, guarded by a database lease.
4. **Streaming as small patches.** A building block is shared as appended patch lines (~200 B each), not as repeated full-spec rewrites (~5 KB each). This keeps data transfer manageable when many people are watching.
5. **The model never writes CSS or code.** Every prop is checked by Zod: enums, hex colours, bounded numbers.

## 4. Data model (Drizzle / SQL sketch)

```sql
create table blocks (
  id          bigserial primary key,          -- feed order
  status      text not null,                  -- 'building' | 'done' | 'failed'
  component   text not null,                  -- e.g. 'dropdown'
  style       text not null,                  -- e.g. '8-bit' or 'glass+8-bit'
  style_label text,                           -- display name; model-invented for remixes
  spec        jsonb,                          -- final json-render spec (set when done)
  prompt      text not null,                  -- human-readable specimen brief ("Copy prompt")
  model       text not null,
  tokens_in   int, tokens_out int,
  build_ms    int,
  error       text,
  created_at  timestamptz not null default now()
);
create index on blocks (status, id desc);

create table block_patches (                  -- exists only while a block is building
  block_id bigint not null references blocks(id) on delete cascade,
  seq      int    not null,
  line     text   not null,                   -- raw JSONL patch line from the model
  primary key (block_id, seq)
);

create table generator (                      -- single row, id = 1
  id            int primary key,
  lease_until   timestamptz not null default 'epoch',
  lease_owner   text,
  last_block_at timestamptz not null default 'epoch',
  paused        boolean not null default false,
  day           date not null default current_date,
  tokens_today  int not null default 0
);

create table heartbeats (
  viewer_id text primary key,                 -- random id kept in sessionStorage
  seen_at   timestamptz not null
);

create table block_state (                    -- shared component state (M6), last writer wins
  block_id bigint not null references blocks(id) on delete cascade,
  el_key   text  not null,                    -- spec element key; '$script' = the AI's shared script run
  key      text  not null,                    -- 'value' | 'checked' | 'page' | 'pressed.<i>'
  value    jsonb not null,
  set_by   text  not null,                    -- public id of the person, or 'ai'
  primary key (block_id, el_key, key)
);
```

### Live queries (sealed on the server)

```sql
-- Q1: specimens in the rolling window, including the one being built
select id, status, component, style, style_label, spec, prompt, model, build_ms
from blocks where status in ('building', 'done') order by id desc limit 40;

-- Q2: in-flight patch lines. NO ORDER BY — ordered append-only live queries
-- cost ~8x more bandwidth (see docs/spike-results.md); the client sorts by seq.
select block_id, seq, line from block_patches;

-- Q3: shared component state for the window (M6). Unordered too; housekeeping prunes it.
select block_id, el_key, key, value, set_by from block_state;
```

> Realtime limitation: live queries can't use `now()` or other non-deterministic
> functions. That's why the viewer count is **not** a live query; the heartbeat
> response returns it instead.

## 5. The skin system (catalog design)

The visual variety comes from combining **theme tokens × effect presets × fonts**,
applied to real Radix/shadcn components.

### 5.1 `Specimen`: the root element of every block
Props (all checked by Zod):
- `tokens`: `background`, `foreground`, `primary`, `primaryForeground`, `muted`,
  `accent`, `border` (hex), `radius` (0–32), `borderWidth` (0–6), `spacing` (`tight|normal|airy`)
- `font`: an enum from the font allowlist
- `backdrop`: `solid | gradient | mesh | grid | dots | scanlines | noise | starfield`, plus up to 3 hex colours
- `presets`: a list of up to 3 effect presets applied by default

Implementation: tokens become shadcn CSS variables (`--primary`, `--radius`, …) set on
the specimen frame. The frame uses `isolation: isolate;
overflow: hidden; max-height` so one block can't affect the rest of the page.
Each block is wrapped in an error boundary.

> ⚠️ Runtime-generated Tailwind classes aren't compiled into the CSS. Generated styling must go only through
> CSS variables, inline styles, and preset classes we write ahead of time.

### 5.2 Effect presets (hand-written CSS, chosen by enum)
Batch 1: `glass`, `pixel-border`, `pixel-shadow`, `hard-offset-shadow`, `neumorphic`
Batch 2: `crt-scanlines`, `neon-glow`, `bevel-3d`, `paper`, `chrome-gradient`, `clay`, `noise`, `outline-only`, `inset`

Every component accepts an optional `skin` prop: `{ presets?: Preset[], tone?: 'primary'|'muted'|'accent' }`
so it can override the specimen's default presets.

### 5.3 Fonts (via `next/font`, allowlisted)
About 8 fonts: a clean sans (shadcn-like), a geometric display font, a pixel font (8-bit), a terminal mono,
a serif (editorial or art deco), a rounded font (clay or Y2K), a groovy display font (70s), a handwritten font (paper).

### 5.4 Components (catalog + registry)
- Layout and text: `Stack`, `Row`, `Heading`, `Text`, `Label`, `Divider`
- Controls: `Button`, `ButtonGroup`, `Dropdown` (Select), `Toggle` (Switch), `Checkbox`, `RadioGroup`, `Slider`, `Input`
- Display: `Card`, `Badge`, `Progress`, `Tabs`, `Accordion`, `Tooltip`, `ToastPreview`, `ModalPreview`, `Stepper`
- Richer pickers (inspired by ui-feed.dev): `Calendar` (date picker), `ColorPicker` (swatches + hue slider),
  `OtpInput`, `Rating`, `SegmentedControl`

Each specimen shows **one component type** in 2–4 variants or states
(e.g. dropdown closed, open, disabled), arranged with layout elements.

### 5.5 Hard limits enforced when a block is validated
- At most 40 elements and a depth of at most 6
- Text props ≤ 80 characters, labels ≤ 30
- No URLs, images, or `href`s anywhere in the catalog
- Every element `type` must be in the catalog, and every `props` must pass its Zod schema

## 6. The style deck (variety engine)

- `deck/styles.ts`: about 40 style entries `{ id, name, brief, suggestedFonts, suggestedPresets, paletteHints }`
  - Examples: shadcn-minimal, glassmorphism, neumorphism, 8-bit, win95-bevel, terminal-crt, brutalism,
    y2k-chrome, vaporwave, cyberpunk-neon, memphis, swiss, art-deco, paper-sketch,
    claymorphism, retro-70s, material, skeuomorphic, pastel-kawaii, dark-luxury, …
- `deck/components.ts`: the component types from §5.4 that can be a specimen's focus
- How a pair is picked:
  - 75%: a fresh (component, style) pair that isn't in the last 30 blocks
  - 20%: a **remix** of two styles (e.g. `glass+8-bit`)
  - 5%: **invent**, where the model names a new style and writes its own brief (stored in `style_label`)

## 7. The generator

### 7.1 Lease (only one generator at a time)
```sql
-- claim (returns a row only if we won)
update generator set lease_until = now() + interval '60 seconds', lease_owner = $1
where id = 1 and lease_until < now() and not paused
returning *;
-- renew after every block and every ~20s while streaming
update generator set lease_until = now() + interval '60 seconds'
where id = 1 and lease_owner = $1;
-- release
update generator set lease_until = 'epoch' where id = 1 and lease_owner = $1;
```
If the function crashes, the lease expires after 60 s and the next heartbeat restarts generation.

### 7.2 Loop (`runLoop`, runs inside `after()`, `maxDuration = 300`)
```
while (timeLeft > 60s):
  if paused or no heartbeat in the last 90s → release, stop
  if tokens_today >= DAILY_TOKEN_BUDGET → release, stop
  await generateBlock()
  renew lease; housekeeping (retention)
  wait until last_block_at + CADENCE (12s)
before exit → fire-and-forget POST /api/generator/continue (x-generator-secret)
```

### 7.3 `generateBlock()`
1. Pick a pair from the deck and insert a `blocks` row with `status='building'`.
2. Build the prompt:
   - **system**: `catalog.prompt({ customRules })` plus fixed art-direction rules. This part stays the same so it can be cached.
   - **user**: the specimen brief (component, style brief, required states, element budget).
3. `streamText({ model, system, prompt })` → feed the text into `createSpecStreamCompiler`.
4. Buffer complete JSONL lines and **batch-insert** them into `block_patches` every ~500 ms (measured sweet spot).
5. When the stream ends: validate the compiled spec (§5.5).
   - Valid → `update blocks set status='done', spec=…, tokens_*, build_ms`, then delete its patches.
   - Invalid or error → `status='failed', error=…`. It's never shown and gets cleaned up later.
6. Add usage to `generator.tokens_today`, resetting it when `day` changes.
7. Hard timeout per block: 45 s → abort and mark the block failed.

### 7.4 Housekeeping (each loop pass)
- Keep the newest 100 `done` blocks and delete the rest.
- Delete `failed` blocks older than 1 hour.
- Delete heartbeats older than 5 minutes.
- Delete leftover `building` blocks older than 2 minutes (their patches go with them via cascade).

## 8. Client (feed)

- `app/page.tsx` (server component): load the last 40 done blocks and the current building block, seal Q1 and Q2,
  and render `<Feed initialData sealed… />` inside `RealtimeProvider`.
- Finished blocks: `useLiveQuery(Q1)` → reverse to oldest-first → `<SpecimenCard><Renderer spec registry/></SpecimenCard>`.
- Building block: `useLiveQuery(Q2)` → push the lines in `seq` order through `createSpecStreamCompiler` → render the partial spec.
  When its id shows up in Q1, swap in the final spec using the same React `key` so it doesn't flicker.
- Scrolling: follow the bottom automatically; pause following when the user scrolls up; show a "↓ Jump to live" button.
- Card chrome: component · style label · build time · model · a "building…" shimmer.
- **Copy prompt** button on each finished card: copies the human-readable brief (`blocks.prompt`) so viewers
  can rebuild the specimen in their own AI tool (the idea comes from ui-feed.dev). The page stays watch-only;
  copying doesn't change anything shared.
- Header: live indicator and "N watching" (returned by the heartbeat).
- Performance: `content-visibility: auto` on cards, at most 40 cards in the DOM.
- Fallback: if Realtime doesn't connect within 5 s or errors, poll `GET /api/feed?after=<id>` every 3 s
  (CDN `s-maxage=2`).

## 9. Repo layout (target)

```
app/
  page.tsx                       # SSR + sealed queries
  layout.tsx                     # fonts, providers
  api/heartbeat/route.ts         # viewer heartbeat + generator kick
  api/generator/continue/route.ts# secret-protected hand-off
  api/feed/route.ts              # polling fallback
  dev/skins/page.tsx             # preset gallery (dev only)
  dev/gallery/page.tsx           # hand-written specs gallery (dev only)
components/
  feed/Feed.tsx, SpecimenCard.tsx, BuildingBlock.tsx, JumpToLive.tsx
  ui/                            # shadcn components
lib/
  db/schema.ts, db/client.ts
  realtime/server.ts             # createRealtime + seal helpers
  realtime/provider.tsx
  catalog/catalog.ts             # defineCatalog (Zod schemas)
  catalog/registry.tsx           # defineRegistry (React impls)
  catalog/skins.css, presets.ts, fonts.ts, tokens.ts
  generator/deck/styles.ts, deck/components.ts, deck/pick.ts
  generator/prompt.ts, generate-block.ts, validate.ts
  generator/lease.ts, loop.ts, budget.ts, housekeeping.ts
drizzle/                         # migrations
docs/spike-results.md
```

## 10. Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Neon pooled connection (from the Vercel ↔ Neon integration) |
| `NEON_AI_GATEWAY_TOKEN` / `NEON_AI_GATEWAY_BASE_URL` | Model access (`neon env pull`) |
| `REALTIME_SECRET` | Secret used to seal live queries |
| `NEXT_PUBLIC_REALTIME_URL` | Realtime endpoint for the client (*exact name and source to confirm in the spike*) |
| `GENERATOR_SECRET` | Protects `/api/generator/continue` |
| `GENERATION_MODEL` | Default model id from the Neon gateway catalog |
| `DAILY_TOKEN_BUDGET` | Hard daily cap on tokens |
| `GENERATION_CADENCE_MS` | Default `12000` |
| `DATABASE_URL_UNPOOLED` | Direct connection for the presence bus (Postgres `LISTEN/NOTIFY` between instances) |
| `MULTIPLAYER` | `off` = watch-only kill switch (no shared state, no cursors). Default on |
| `PRESENCE_URL` | Override the presence socket URL (dev default: `ws://localhost:3001/api/presence`) |
| `PRESENCE_ALLOWED_ORIGINS` | Extra origins allowed to open presence sockets (comma-separated) |

---

## 11. Delivery plan: small slices

Each slice is meant to be a small PR (about ½ day or less) with a clear **done when**.

### M0: Foundations

- [x] **S0.1 Scaffold the app.** Next.js 16 + TS + Tailwind + ESLint, `shadcn init`, empty page saying "Endless UI".
  *Done when:* `pnpm dev` works and it's deployed to Vercel (preview URL).
- [x] **S0.2 Neon project.** New project, Postgres 18, `aws-us-east-1`, Realtime enabled (this permanently sets `wal_level=logical`
  and is fine on a fresh project), connected to Vercel through the Neon integration, AI Gateway credential created.
  *Done when:* `vercel env pull` / `neon env pull` fill `.env.local`, and the Vercel project region is `iad1`.
- [x] **S0.3 Drizzle + schema.** Drizzle config, schema from §4, first migration, seed the `generator` row.
  *Done when:* the migration has been applied to the Neon `main` branch and `db.select().from(blocks)` works from a route.

### M1: Spike (go/no-go gate) ⚠️ do this before building anything else

- [x] **S1.1 Realtime hello.** A sealed live query on a test table, `useLiveQuery` on a page, and a button that inserts a row.
  *Done when:* two browsers see the row in < 1 s. Write down the observed latency.
- [ ] **S1.2 AI Gateway hello.** ⛔ *Blocked: org has no AI Gateway credits (403). Replay model used meanwhile.* `/api/spike/ai` streams text through `@neon/ai-sdk-provider` for 2–3 candidate models.
  *Done when:* time to first token and tokens/s are recorded for each model.
- [x] **S1.3 json-render hello.** Small catalog (`Card`, `Button`, `Text`), standalone mode, `useUIStream` renders a generated card locally.
  *Done when:* a prompt produces a rendered card while it streams.
- [x] **S1.4 End-to-end live build.** The server generates → patch lines go into `block_patches` → a second browser compiles
  them through Realtime and watches the card build.
  *Done when:* the build is visible live in a second browser. Measure **bytes on the wire per block** (DevTools WS frames)
  for (a) appended patch lines and (b) rewriting the full spec on every update.
- [x] **S1.5 Spike write-up + decision.** `docs/spike-results.md`: latency, data transfer, model speed and quality, any problems.
  *Go:* keep Neon Realtime. *No-go:* switch the transport (polling `/api/feed`, or SSE from a single fan-out source)
  and keep everything else the same.

### M2: Skin system (most of the visual quality comes from here)

- [x] **S2.1 Specimen frame.** `Specimen` catalog entry + React impl: tokens → CSS vars, backdrop, isolation, error boundary.
  *Done when:* hand-written specs in `/dev/gallery` look completely different just by changing tokens.
- [x] **S2.2 Font allowlist.** About 8 fonts with `next/font`, exposed as an enum, mapped to CSS vars.
  *Done when:* each font renders in the gallery with no layout shift.
- [x] **S2.3 Presets batch 1.** `glass`, `pixel-border`, `pixel-shadow`, `hard-offset-shadow`, `neumorphic`.
  *Done when:* `/dev/skins` shows each preset on a button, input, and card.
- [x] **S2.4 Presets batch 2.** `crt-scanlines`, `neon-glow`, `bevel-3d`, `paper`, `chrome-gradient`, `clay`, `noise`, `outline-only`, `inset`.
  *Done when:* they're added to `/dev/skins`, and they still look right when combined (2–3 presets at once).
- [x] **S2.5 Components batch 1.** `Stack`, `Row`, `Heading`, `Text`, `Label`, `Divider`, `Button`, `ButtonGroup`, `Badge` (catalog + registry + `skin` prop).
- [x] **S2.6 Components batch 2.** `Dropdown`, `Toggle`, `Checkbox`, `RadioGroup`, `Slider`. They must be interactive in each viewer's own browser.
- [x] **S2.7 Components batch 3.** `Input`, `Card`, `Tabs`, `Accordion`, `Progress`, `Tooltip`, `ToastPreview`, `ModalPreview`, `Stepper`.
  (`ModalPreview` and `ToastPreview` render inside the frame, never as real portals or overlays.)
- [x] **S2.7b Components batch 4 (pickers).** `Calendar`, `ColorPicker`, `OtpInput`, `Rating`, `SegmentedControl`.
  *Done when:* each one works inside a specimen frame and picks up tokens and presets (e.g. an 8-bit calendar or a glass colour picker).
- [x] **S2.8 Quality gate.** Hand-write 6 specs (shadcn, glass, 8-bit, retro-70s, brutalism, terminal) in `/dev/gallery`.
  *Done when:* each one is clearly recognisable as its style **without AI**. If it isn't, add presets before moving on.

### M3: Generator

- [x] **S3.1 Style deck.** `styles.ts` (start with 20, grow to 40), `components.ts`, `pick.ts` (recent exclusion, remix, invent).
  *Done when:* unit tests cover the distribution and the no-repeat rule.
- [x] **S3.2 Prompt builder.** System prompt = `catalog.prompt()` + art-direction rules; user prompt = specimen brief.
  *Done when:* a snapshot test passes and the system prompt is byte-identical across calls (so it can be cached).
- [x] **S3.3 Validation.** `validate.ts`: catalog types, Zod props, element and depth limits, text lengths, no URLs.
  *Done when:* unit tests with good and bad specs pass.
- [x] **S3.4 `generateBlock()`.** Stream → compiler → batched patch inserts → finalize/validate → done or failed, recording tokens and timing, 45 s timeout.
  *Done when:* `pnpm gen:once` (a script) produces a `done` block that a dev page renders.
- [x] **S3.5 Lease.** Claim, renew, and release SQL in `lease.ts`.
  *Done when:* a test with 10 parallel claims has exactly one winner.
- [x] **S3.6 Budget + kill switch.** Daily token counter with day rollover, `DAILY_TOKEN_BUDGET`, `paused` flag.
  *Done when:* with the budget set to 0, no generation happens.
- [x] **S3.7 Loop + hand-off.** `runLoop()` from §7.2 and `/api/generator/continue` protected by the secret.
  *Done when:* generation keeps going past one function's `maxDuration` with no gap longer than about 2× the cadence.
- [x] **S3.8 Heartbeat endpoint.** Upsert the viewer, return the viewer count, claim the lease and start `runLoop` with `after()` when it's free.
  *Done when:* opening the page starts generation; closing every tab stops it within about 90 s.
- [x] **S3.9 Housekeeping.** Retention rules from §7.4.
  *Done when:* the row counts stay bounded during a 1-hour soak.

### M2.5: UI SDK foundation ⭐ first priority

Rebuild every specimen component on `@ui-sdk/react`, keep the skin system, and grow the catalog with
components only UI SDK makes cheap to offer. API reference for this repo: `docs/ui-sdk-reference.md`.

- [x] **U0 Install + agent notes.** `@ui-sdk/react` + `@ui-sdk/core`, AGENTS.md note pointing at the shipped docs.
- [x] **U1 Controls on UI SDK.** Button, Toggle/Switch, Checkbox, Radio, Slider, Input — skin presets keyed off UI SDK's
  `data-*` state attributes. *Done when:* `/dev/gallery` batch 1–2 renders identically or better, keyboard works.
- [x] **U2 Popups on UI SDK.** Select (Dropdown), Menu, Tooltip — rendered in place (no portals) so they inherit the specimen theme.
- [x] **U3 Display on UI SDK.** Tabs, Accordion, Progress/Meter, Toast, Dialog/Alert Dialog, Separator.
- [x] **U4 Pickers on UI SDK.** Calendar, Color Picker, OTP Input, Rating, Segmented Control.
- [x] **U5 New UI SDK-only components.** Combobox, Command, Number Input, Token Input, Tree, Toolbar, Date Picker,
  Time Input, Pagination, Resizable — added to the catalog, deck and prompt.
- [x] **U6 Remove Radix.** No `radix-ui` imports left in specimen code; quality-gate fixtures re-shot and passing.
- [x] **U7 "Built with UI SDK" surfacing.** Each card names the UI SDK components it uses (from the spec), and the
  copy-prompt says "with ui-sdk" so the prompt rebuilds it with the same library.

### M4: Feed

- [x] **S4.1 SSR + providers.** `page.tsx` loads initial data, seals Q1 and Q2, and adds `RealtimeProvider`.
- [x] **S4.2 Finished feed.** Q1 → list of `SpecimenCard`s, oldest at top and newest at bottom.
- [x] **S4.3 Building block.** Q2 → compiler → live partial render; swap to the final spec without flicker.
  *Done when:* two browsers show the same block being built and both switch to "done" at the same time.
- [x] **S4.4 Auto-follow scroll.** Stick to the bottom, pause when the user scrolls up, "Jump to live" button.
- [x] **S4.5 Card chrome + motion.** Label, style, build time, model, building shimmer, enter animation (respect `prefers-reduced-motion`).
- [x] **S4.5b Copy prompt.** The generator writes a readable brief to `blocks.prompt`, and the card has a "Copy prompt" button with a toast.
  *Done when:* pasting the copied prompt into a chat model produces a recognisably similar component.
- [x] **S4.6 Header + viewer count.** Live dot and "N watching" from the heartbeat response.
- [x] **S4.7 Idle and empty states.** "Waking up the generator…" when nothing is building and the last block is older than 20 s.
- [x] **S4.8 Polling fallback.** `/api/feed?after=` + client fallback when Realtime fails.
  *Done when:* with Realtime blocked in DevTools, the feed still updates within about 3 s.

### M5: Hardening and launch

- [x] **S5.1 Observability.** Structured log per block (model, tokens, ms, outcome, error) + `/api/stats` (protected by the secret):
  blocks/hour, failure rate, tokens today.
- [ ] **S5.2 Model bake-off.** ⛔ *Tooling ready (`scripts/model-bench.ts`); blocked on AI Gateway credits (403).* 3 models × 20 blocks; score style accuracy, validity rate, and speed. Pick the default
  (target: < 10 s per block, > 90% valid).
- [x] **S5.3 Subscriber load test.** A script opens 100 → 500 → 1,000 Realtime subscribers; measure delivery latency,
  errors, and data transfer. Write the results down; this tells us the real limits before sharing the link widely.
- [x] **S5.4 Abuse protection.** Vercel WAF rate limit on `/api/heartbeat` (per IP); heartbeat ignores malformed ids;
  the continue endpoint requires the secret.
- [ ] **S5.5 Performance pass.** ◐ *Done: 12-card window, SSR specimens, font preload, a11y 97, best practices 100. Perf 64–80 (target 90 not met; see docs/spike-results.md).* DOM cap, `content-visibility`, font subsetting, Lighthouse ≥ 90 on mobile.
- [x] **S5.6 Launch checklist.** *Checklist in README; the account-side steps (credits, secret, domain, firewall) are yours.* Budget set, production branch credentials checked, OG image, domain, README.

### M5.5: The AI uses what it built (UI SDK agent bridge) ⭐

UI SDK's `createAgent()` bridge can `snapshot()` components and `act()` on them (`setValue`, `press`, …), reporting
`source: "agent"` on every change. Each specimen gets a short **interaction script** the AI writes, played in every
viewer's browser right after the specimen finishes — "watch the AI try its own component".

- [x] **A1 Script format + validation.** `/script` patch: ≤ 6 steps `{ ref: <label in this spec>, action, args }`;
  validator checks every ref names a labelled UI SDK component in the spec and the action is allowed for its kind.
- [x] **A2 Prompt + fixtures.** The model appends the `/script` line last; every hand-written fixture gets a script.
- [x] **A3 Player.** One bridge per page; while a script plays, every other specimen is wrapped in `data-agent-hidden`
  so labels resolve inside the playing specimen only. Steps run one at a time (~0.9 s apart) via `agent.act`.
- [x] **A4 Visible agent.** `onValueChange` / `subscribe` with `source === "agent"` drives an "✦ AI is trying it" badge
  and a highlight ring on the component being operated. Viewers can interrupt by interacting.

### M6: Multiplayer — shared interactions + live cursors ⭐ (2026-11-30)

Plan, design and decisions: [docs/multiplayer-plan.md](./docs/multiplayer-plan.md). Measurements: `docs/spike-results.md` § M6.0.

- [x] **M6.0 WebSocket spike** — Vercel WebSocket route + Postgres `LISTEN/NOTIFY` between instances (local GO; confirm on a preview deploy).
- [x] **M6.1 Identity + presence** — generated names/colours, exact online count, socket rotation before `maxDuration`.
- [x] **M6.2 Live cursors** — card-anchored, eased, click ripples, people-above/below chips, interest management, caps.
- [x] **M6.3 Shared component state** — `block_state` + live query Q3, `/api/state` validated against the spec, 18 controlled component types, **the AI's script plays once for everyone** (server clock).
- [x] **M6.4 Live drag echo** — slider and colour-picker drags stream mid-drag; the release is saved.
- [x] **M6.5 Guards** — rate limits, origin check, `MULTIPLAYER=off`, no free text shared, overlay hidden from assistive tech.
- [x] **M6.6 Load test** — `scripts/presence-load.ts` (10/50/200 viewers, 2 instances, socket rotation, 10-minute soak).

### M7: Later / nice-to-have (not committed)

- Model rotation, with "built by X" shown on each card
- "Eras": the deck leans toward one style family for 10 minutes at a time
- Click a specimen to copy its spec or the React code
- Share a permanent link to a specimen (which would require longer retention)

---

## 12. Risks and limits

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| R1 | **Neon Realtime is in beta** (since 2026-10-16): no published limits; **measured (S5.3, Free plan): ~300 concurrent subscribers clean, load shedding (`backend_overloaded`) between 300 and 600** | **High** | Polling fallback that also catches flapping connections; CDN-cached `/api/feed`; re-test on the launch plan; pin package versions |
| R2 | Realtime requirements: Postgres 18 only, beta regions only, no RLS, enabling it sets `wal_level=logical` permanently and restarts compute | Low | Use a fresh, dedicated project in `aws-us-east-1` and don't use RLS |
| R3 | Data transfer: N viewers × every patch | Medium | Appended patch lines, 250 ms batching, rolling window; measured in S1.4 and S5.3 |
| R4 | AI cost | Low | Runs only while viewers are watching, cadence cap, daily token budget, kill switch. Neon's own spend controls are "coming soon", so we track spend ourselves. |
| R5 | Gateway rate limits aren't documented | Low | Our rate is ≤ ~5 requests/min. Handle 429s with backoff and mark the block failed. |
| R6 | Model too slow or too plain to keep the stream lively | Medium | S5.2 bake-off; small element budget; cached system prompt |
| R7 | Repetitive output ("another rounded blue button") | Medium | Style deck + recent exclusion + remixes + strong art-direction rules |
| R8 | The skin system can't produce convincing styles | Medium | S2.8 quality gate before any AI work; add presets as needed |
| R9 | json-render API changes (vercel-labs, pre-1.0) | Low–Med | Pin the version; keep our catalog and registry wrapper thin |
| R10 | Viewer heartbeat flood (writes and function invocations) | Low–Med | 45 s heartbeat with jitter; WAF rate limit; heartbeats only take the lease if it's free |
| R11 | Function crashes mid-loop leave generation stopped | Low | 60 s lease expiry + heartbeat restart; cleanup of leftover `building` blocks |
| R12 | Neon compute stays awake while anyone is subscribed | Low | Expected and accepted for a demo; it scales to zero when nobody's watching |
| R13 | **UI SDK is in beta** (`0.1.0-beta.13`): APIs may change | Medium | Pin the exact version; keep each component wrapper thin; the shipped Markdown docs are the source of truth |
| R14 | Agent-bridge labels must be unique within a specimen | Low | `data-agent-hidden` on every other specimen while a script plays; validator rejects duplicate labels referenced by a script |
| R15 | **WebSockets in Next.js on Vercel** rely on `upgradeWebSocket()` from `@vercel/functions` (only the Vercel runtime can upgrade; `next dev`/`next start` can't) | Medium | Local dev runs the same hub in `scripts/presence-server.ts`; the socket is optional (no cursors, everything else works); `MULTIPLAYER=off` kill switch |
| R16 | Cursor fan-out is N² | Medium | Only cursors on cards a viewer can see, ≤ 30 per frame, 10 Hz ticks, publishes coalesce when the bus is slow — ~7 KB/s per viewer even with 200 on one card |
| R17 | Shared state is open to anyone (no accounts) | Low | Values must be ones the specimen offers (checked against its spec); no free text; per-IP and per-viewer rate limits; rolling window |

## 13. Open questions

1. Default model: decided by the S5.2 bake-off. Should the model name be shown on each card?
2. Is the viewer count wanted in v1, or is the live dot enough?
3. Domain and name for the public demo?
4. Is a daily budget enough on its own, or do we also want an hourly cap?

## 14. Decision log

- 2026-11-26: Shared, watch-only stream of component specimens across many styles; short rolling history; a demo, not a product.
- 2026-11-26: Generation runs only while viewers are watching, using a database lease (no cron) → works on any Vercel plan, and AI cost is capped.
- 2026-11-26: A building block is streamed as appended patch lines rather than full-spec rewrites (to be checked in S1.4).
- 2026-11-26: The model controls the look only through Zod-checked tokens, presets, and fonts; it never writes CSS or code.
- 2026-11-26: Spike: Q2 (patches) must be unordered (8x less bandwidth); flush every 500 ms; Q1 includes the building row. ~18 KB per specimen per viewer.
- 2026-11-26: Neon AI Gateway blocked on credits; a replay model (pre-written specs streamed as JSONL) stands in so every other slice can ship.
- 2026-11-27: Load test: Realtime handles ~300 concurrent viewers cleanly on the Free plan, then sheds load; fallback now polls when the connection flaps.
- 2026-11-26: **UI SDK is the first priority.** "UISDK by Vercel" in the brief meant ui-sdk.dev (headless behaviours), not json-render/AI SDK; UI SDK replaces Radix for all specimen behaviour, and its agent bridge powers "the AI uses what it built" (M5.5). json-render + AI SDK stay as the generation/rendering pipeline.
- 2026-11-26: Inspired by ui-feed.dev: interactive try-it specimens, richer pickers (calendar, colour picker), "Copy prompt" on each card.
- 2026-11-30: **Multiplayer.** Shared component state goes through Neon Realtime (a `block_state` live query); cursors go over WebSockets (Vercel `upgradeWebSocket` + Postgres `LISTEN/NOTIFY`), because Neon Realtime has no broadcast and cursor traffic would compete with the feed. Text stays local, names are generated, and the AI's script plays once, shared, driven by the generator.
