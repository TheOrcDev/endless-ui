# Generation cost — investigation and plan

Checked 2026-12-11 against production (`/api/feed`, last 40 blocks) and the generator code.
Prices are from the Anthropic pricing page (fetched 2026-12-11) and neon.com/models (fetched
2026-12-11). They're the same on the Neon AI Gateway for Opus 5.5 and Haiku 5.5. **Sonnet 5.5 cache
reads cost $0.20/MTok on Neon, against $0.10 first-party.**

## Status (2026-12-11)

| Item | State |
|---|---|
| C1 cost logging | **Done.** Every `evt: "block"` log line has `no_cache_in`, `cache_read`, `cache_write`, `reasoning`, `usd` and `usd_today`; `/api/stats` shows `costTodayUsd`. |
| C2 prompt caching | **Done.** The system prompt carries a cache breakpoint. Check `cache_read` ≈ 4.9k on the second production block. |
| C3 dollar budget | **Done.** `DAILY_BUDGET_USD`, and the archive carries the wall when it runs out or after 3 AI failures in a row (5 min rest). |
| C4 idle tabs | **Done.** Hidden tabs and tabs idle for 10 min stop sending heartbeats; the wall says the AI is resting. |
| C5 archive mix | **Done, on by default** (`ARCHIVE_EVERY=2`). Housekeeping now keeps 500 AI originals for it. Cadence is unchanged; `GENERATION_CADENCE_MS` is the knob. |
| C6 bake-off | **Tooling done.** It can't run from the dev org (AI Gateway 403), so run it with production's gateway credentials, then score at `/dev/bakeoff`. |
| C7 compact format | **Built, off** (`GENERATION_FORMAT=compact`). The bake-off includes `claude-haiku-5-5@medium+compact`; only switch it on if it scores as well. |

## What production does today

| | Today |
|---|---|
| Model | **`claude-opus-5-5`** for all 40 recent blocks (40/40 valid, no failures). Requests go through the Neon gateway's Anthropic Messages route. |
| Effort | `low` (`providerOptions.anthropic.effort`, which reaches `output_config.effort`). Thinking is always on with Opus 5.5. |
| Prompt caching | **None.** No `cacheControl` anywhere, so the 15.6k-character system prompt is billed at full input price on every block. |
| Input per block | About 5,200 tokens (estimated from characters). About 95% of it is the system prompt, which is byte-identical on every call. |
| Output per block | JSONL patch text: median 2,600 characters, ≈ 900 tokens, plus thinking (unknown, not logged). **I estimate 1,000–2,500 output tokens in total.** |
| Build time | Median 10.6 s, p90 12.8 s. |
| How often | One block every ~12 s, **whenever at least one tab is sending heartbeats**. That's ~300 blocks per hour, however many people are watching. |
| Unwatched tabs | `use-heartbeat.ts` keeps beating in hidden tabs, and throttled timers still fire inside the 90 s viewer TTL. **One forgotten background tab keeps Opus generating all night.** |
| Budget | `DAILY_TOKEN_BUDGET` counts raw tokens, cached ones at full weight. Caching on its own would therefore save money without letting the wall run any longer. |

**Cost per block and per hour** (estimated from the code, at 1,500 output tokens; real tokens are in
`blocks.tokens_in/out`, see "Needs the owner"):

| Setup | Per block | Per hour of generation (300 blocks) | 24 h |
|---|---|---|---|
| **Today**: Opus 5.5, no cache | ≈ $0.051 | ≈ $15 | ≈ $365 |
| Opus 5.5 + prompt caching | ≈ $0.032 | ≈ $9.6 | ≈ $230 |
| Sonnet 5.5 + caching (Neon rates) | ≈ $0.017 | ≈ $5 | ≈ $120 |
| Haiku 5.5 + caching | ≈ $0.0008 | ≈ $0.25 | ≈ $6 |

Once caching is on, **output tokens are about 95% of the bill**. Every remaining saving comes from
one of three places:
- making fewer blocks;
- producing fewer output tokens per block;
- paying less per output token, which means a cheaper model.

## The plan

The levers are listed in the order to apply them. Free wins don't change what the model produces.
Tradeoffs go through the bake-off in C6 first.

### C1 — Log what each block really costs (free, do first)
- In `generate-block.ts`, record these from `result.usage` / `providerMetadata`:
  - uncached input;
  - cache read and cache write tokens;
  - output tokens;
  - reasoning tokens, when reported.
- Compute **USD per block** from a small rate table keyed by model.
- Add both to the `evt: "block"` log line and to `/api/stats`.
- Without this, none of the savings below can be checked.

### C2 — Prompt caching on the system prompt (free, ≈ 35–40% off today's bill)
- In `streamText`, replace `system: SYSTEM_PROMPT` with the AI SDK 7 form:
  ```ts
  instructions: { role: "system", content: SYSTEM_PROMPT,
                  providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } },
  ```
- The prompt is already byte-identical (snapshot test), ~5k tokens, well above the 512-token
  minimum.
- Blocks start every ~12 s, so the default 5-minute cache never goes cold while anyone watches. The
  1-hour cache would only add cost.
- Same change in `scripts/model-bench.ts`, so the bake-off measures with the cache on.
- **Verify:** from the second block on, cache-read tokens ≈ 4.9k and uncached input ≈ 250.
- Quality impact: none. The model sees exactly the same prompt.

### C3 — Budget in dollars, not tokens (free)
- Add `DAILY_BUDGET_USD` (keep `DAILY_TOKEN_BUDGET` working) and charge each block its C1 cost.
- Otherwise caching or a cheaper model won't buy any extra hours of generation.
- Pair it with the launch plan's replay fallback (P0-1), so the wall keeps moving when the budget
  runs out.

### C4 — Stop generating for tabs nobody is looking at (free; possibly the biggest saving)
- `use-heartbeat.ts`:
  - skip the beat while `document.visibilityState !== "visible"`;
  - stop beating after 10 min with no pointer, scroll or key input, and show a small "Paused —
    move to resume" chip;
  - beat again immediately on return (the existing `visibilitychange` handler).
- The server keeps the 90 s viewer TTL. The generator stops ≤ 90 s after the last real viewer
  leaves.
- Quality impact: none. Every hour when only idle tabs are open currently costs ≈ $15. The real
  share of such hours shows up in `heartbeats` / block timestamps; see "Needs the owner".

### C5 — Make fewer blocks (product choice, not quality)
- **Mix in the archive.** Block ids reach ~7,600, but housekeeping kept only the newest 100, so the
  archive starts with ~60 specimens behind the wall and now grows to 500. Every other block, or
  every Nth, could replay a past high-quality specimen through the existing replay model. It's free, and
  the quality is the same because they are real AI outputs.
  - Keep it honest with a subtle "from the archive" tag on the card.
  - That halves spend at N = 2.
- **Slower cadence.** `GENERATION_CADENCE_MS=20000` cuts spend by ~40% (env only, no code).

### C6 — A cheaper model, chosen by a blind bake-off (the biggest lever; needs the eval)
- **Candidates:**
  - Opus 5.5 `low`, the baseline;
  - Sonnet 5.5 at `low` and `medium`, ≈ ½ the cost;
  - Haiku 5.5 at `medium` (its default) and `low`, ≈ 1/40 the cost.
- **Eval** (extends `scripts/model-bench.ts`):
  - 20 fixed briefs (`mulberry32(42)`), the same for every model, with remix and invent modes
    included;
  - automatic checks: valid rate (`validateSpec`), UI-rule fixes, script steps, build time < 10 s,
    output tokens and cost per valid block;
  - render each output to a screenshot (`scripts/shot.ts`) and put them in a grid with the model
    names hidden. You pick the better one per brief, or score them 1–5.
  - "Same quality" means: valid rate ≥ 95%, and blind preference within noise of Opus.
- **Possible outcome:** a mixed setup. Haiku or Sonnet for normal blocks, and Opus only for
  "invent a new style" blocks, where taste matters most.
- **Cost of the bake-off itself:** about 20 briefs × 5 setups. **Under $3 in total**; most of it
  is the Opus baseline.

### C7 — Fewer output tokens per block (optional; needs the C6 eval)
- 36% of the output characters are the JSON Patch envelope (`{"op":"add","path":"/elements/…`).
  That's an estimated **15–25% of output tokens**.
- A compact line format (`key Type {props} children`), converted back to patches in
  `patch-writer.ts`, would cut it. But it changes what the model writes, so only adopt it if the
  bake-off shows no drop in validity or looks.
- Lower priority once C6 picks a cheaper model.

## Levers deliberately skipped

- **Batch API (−50%):** watching the AI build live is the product, and results can take up to 24 h.
  C5's archive mix gets a similar saving without faking a live build.
- **Trimming the 9.9k-character component reference:** after C2 it's billed at the cache-read rate
  (5% of input). Saving it is worth cents a day, and trimming it risks quality.
- **Compaction, context editing, tool search:** every block is a single request with no tools.
- **Higher effort or fast mode:** both cost more. There's no failure rate to fix (40/40 valid).

## Needs the owner

1. Real numbers from the production database, read-only:
   ```sql
   select model, count(*), round(avg(tokens_in)) as avg_in, round(avg(tokens_out)) as avg_out,
          round(avg(build_ms)) as avg_ms
   from blocks where created_at > now() - interval '7 days' and status = 'done' group by model;

   select date_trunc('hour', created_at) as h, count(*) from blocks
   where created_at > now() - interval '3 days' group by 1 order by 1;  -- hours generating, incl. overnight
   ```
   The second query shows how many hours the wall generated with nobody really watching (C4).
2. Approve the bake-off spend (C6, < $3) and the blind-review step.

## Order

1. **Before launch, ~1–2 h, no quality risk:** C1, C2, C3, C4. Deploy, check the cache-read tokens
   on the first blocks.
2. **Launch day:** decide C5 (archive mix / cadence) from the live cost per hour.
3. **After launch:** C6 bake-off, then switch the model if it passes; C7 only if still worth it.
