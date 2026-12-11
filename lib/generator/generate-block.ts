import type { Spec } from "@json-render/core";
import { type LanguageModel, streamText } from "ai";
import { desc, eq, inArray, sql } from "drizzle-orm";

import { createReplayModel } from "@/lib/ai/replay-model";
import { generationModelId, isReplay, languageModel, REPLAY_MODEL_ID } from "@/lib/ai/model";
import { costUsd, usageBreakdown, type UsageBreakdown } from "@/lib/ai/pricing";
import { FIXTURE_SPECIMENS, type FixtureSpecimen } from "@/lib/catalog/fixtures/specimens";
import type { ScriptStep } from "@/lib/agent/script";
import { getDb, schema } from "@/lib/db/client";
import { applyUiRules, type UiRulesReport } from "@/lib/ui-rules/rules";

import { type ArchiveCandidate, archiveModelId, pickArchive } from "./archive";
import { addUsageSql, ensureCostColumn } from "./budget";
import { COMPONENT_BY_ID } from "./deck/components";
import { type Pick, pickNext, type RecentBlock, type Rng } from "./deck/pick";
import { writePatchesFromStream } from "./patch-writer";
import { briefOf, buildCopyPrompt, buildUserPrompt, type OutputFormat, outputFormat, systemPrompt } from "./prompt";
import { validateSpec } from "./validate";

export const BLOCK_TIMEOUT_MS = 45_000;
export const MAX_OUTPUT_TOKENS = 8_000;

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: readonly Effort[] = ["low", "medium", "high", "xhigh", "max"];

/** Effort for Claude models (`GENERATION_EFFORT`, default `low`). */
export function generationEffort(): Effort {
  const e = process.env.GENERATION_EFFORT?.trim() as Effort | undefined;
  return e && EFFORTS.includes(e) ? e : "low";
}

/**
 * The request every generation sends (also used by the model bake-off, so
 * it measures exactly what production runs). The system prompt carries a
 * cache breakpoint: it's byte-identical on every call and blocks start ~12 s
 * apart, so after the first block it's billed at the cache-read rate.
 */
export function generationCallOptions(opts: { format?: OutputFormat; effort?: Effort } = {}) {
  return {
    instructions: {
      role: "system" as const,
      content: systemPrompt(opts.format ?? outputFormat()),
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" as const } } },
    },
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    providerOptions: { anthropic: { effort: opts.effort ?? generationEffort() } },
  };
}

/** Where a block came from: a new AI build, a replay of an earlier AI build, or a hand-written fixture. */
export type BlockSource = "ai" | "archive" | "replay";

export interface GenerateResult {
  blockId: number;
  status: "done" | "failed";
  source: BlockSource;
  component: string;
  style: string;
  styleLabel: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  /** Billed meters and USD (AI blocks only). */
  usage?: UsageBreakdown;
  costUsd: number;
  buildMs: number;
  lines: number;
  error?: string;
  /** Which UI best-practice rules fixed or flagged the specimen (done blocks only). */
  uiRules?: UiRulesReport;
  /** The finished specimen's interaction script (done blocks only), played for everyone. */
  script?: ScriptStep[];
}

export interface GenerateOptions {
  rng?: Rng;
  /** Called after each patch flush (e.g. to renew the generator lease). */
  onProgress?: () => Promise<void> | void;
  signal?: AbortSignal;
  modelId?: string;
  /** Test hook: use this model instead of the configured one. */
  model?: LanguageModel;
  /** `archive` replays an earlier AI build for free (falls back to a fixture when there is none). Default `ai`. */
  source?: "ai" | "archive";
  /** Test hook: replay this archived block. */
  archive?: ArchiveCandidate;
  /** Recent blocks (newest first) if the caller already has them. */
  recent?: RecentBlock[];
}

export async function recentBlocks(limit = 30): Promise<RecentBlock[]> {
  return getDb()
    .select({
      component: schema.blocks.component,
      style: schema.blocks.style,
      model: schema.blocks.model,
      // The picker's brief lives in the stored spec (no extra columns needed).
      composition: sql<string | null>`${schema.blocks.spec}->'brief'->>'composition'`,
      subject: sql<string | null>`${schema.blocks.spec}->'brief'->>'subject'`,
    })
    .from(schema.blocks)
    .where(inArray(schema.blocks.status, ["building", "done"]))
    .orderBy(desc(schema.blocks.id))
    .limit(limit);
}

/** Replay mode: pick a hand-written specimen that wasn't shown recently. */
function pickFixture(recent: RecentBlock[], rng: Rng): FixtureSpecimen {
  const recentStyles = new Set(recent.slice(0, Math.min(8, FIXTURE_SPECIMENS.length - 1)).map((b) => b.style));
  const pool = FIXTURE_SPECIMENS.filter((f) => !recentStyles.has(f.style));
  const list = pool.length ? pool : FIXTURE_SPECIMENS;
  return list[Math.floor(rng() * list.length)];
}

/** The parts of an archived spec that go back on the wall (its brief is stored, not streamed). */
function archivedSpec(c: ArchiveCandidate): Spec {
  const { root, elements, script } = c.spec as Spec & { script?: unknown };
  return { root, elements, ...(Array.isArray(script) ? { script } : {}) } as Spec;
}

/**
 * Generate one specimen end to end: pick → insert `building` row → stream
 * patches → validate → finalize as `done` (or `failed`). Patches are removed
 * in the same transaction that publishes the final spec.
 */
export async function generateBlock(opts: GenerateOptions = {}): Promise<GenerateResult> {
  const rng = opts.rng ?? Math.random;
  const configured = opts.modelId ?? generationModelId();
  const db = getDb();
  const recent = opts.recent ?? (await recentBlocks());

  // Decide the source. The archive needs an earlier AI build; without one it's a fixture replay.
  let source: BlockSource = isReplay(configured) ? "replay" : "ai";
  let archived: ArchiveCandidate | null = null;
  if (opts.source === "archive") {
    archived = opts.archive ?? (await pickArchive(recent));
    source = archived ? "archive" : "replay";
  }
  const modelId = source === "ai" ? configured : source === "archive" ? archiveModelId(archived!.model) : REPLAY_MODEL_ID;
  const format: OutputFormat = source === "ai" ? outputFormat() : "jsonl";

  let component: string;
  let style: string;
  let styleLabel: string;
  let copyPrompt: string;
  let userPrompt = "";
  let replaySpec: Spec | undefined;
  let pick: Pick | undefined;
  if (source === "archive") {
    component = archived!.component;
    style = archived!.style;
    styleLabel = archived!.style_label ?? archived!.style;
    copyPrompt = archived!.prompt;
    replaySpec = archivedSpec(archived!);
  } else if (source === "replay") {
    const fixture = pickFixture(recent, rng);
    component = fixture.component;
    style = fixture.style;
    styleLabel = fixture.styleLabel;
    copyPrompt = fixture.prompt;
    replaySpec = fixture.spec;
    userPrompt = `COMPONENT — ${COMPONENT_BY_ID.get(fixture.component)?.name ?? fixture.component}\nSTYLE — ${fixture.styleLabel}`;
  } else {
    const p = pickNext(recent, rng);
    pick = p;
    component = p.component.id;
    style = p.styleId;
    styleLabel = p.styleLabel;
    copyPrompt = buildCopyPrompt(p);
    userPrompt = buildUserPrompt(p, format);
  }

  const [row] = await db
    .insert(schema.blocks)
    .values({ status: "building", component, style, style_label: styleLabel, prompt: copyPrompt, model: modelId })
    .returning({ id: schema.blocks.id });
  const blockId = row.id;
  const started = Date.now();

  const timeout = AbortSignal.timeout(BLOCK_TIMEOUT_MS);
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;

  const finish = async (status: "done" | "failed", patch: Partial<typeof schema.blocks.$inferInsert>, usd = 0) => {
    // Archive and fixture replays are free; AI usage counts against the daily budget.
    const tokens = source === "ai" ? (patch.tokens_in ?? 0) + (patch.tokens_out ?? 0) : 0;
    const withCost = await ensureCostColumn();
    await db.batch([
      db.update(schema.blocks).set({ status, build_ms: Date.now() - started, ...patch }).where(eq(schema.blocks.id, blockId)),
      db.delete(schema.blockPatches).where(eq(schema.blockPatches.block_id, blockId)),
      db.update(schema.generator).set({ last_block_at: sql`now()` }).where(eq(schema.generator.id, 1)),
      db.execute(addUsageSql(tokens, source === "ai" ? usd : 0, withCost)),
    ]);
  };
  const base = { blockId, source, component, style, model: modelId };

  let streamError: unknown;
  try {
    const result =
      source === "ai"
        ? streamText({
            onError: ({ error }) => void (streamError = error),
            model: opts.model ?? languageModel(modelId),
            ...generationCallOptions({ format }),
            prompt: userPrompt,
            abortSignal: signal,
          })
        : streamText({
            onError: ({ error }) => void (streamError = error),
            model: opts.model ?? createReplayModel(() => replaySpec!, { chunkDelayInMs: 22 }),
            prompt: userPrompt || "replay",
            abortSignal: signal,
          });
    const written = await writePatchesFromStream(blockId, result.textStream, { onFlush: opts.onProgress, format });
    const usage = await result.usage;
    const meters = source === "ai" ? usageBreakdown(usage) : undefined;
    const usd = meters ? costUsd(modelId, meters) : 0;
    const tokensIn = source === "ai" ? (usage.inputTokens ?? 0) : 0;
    const tokensOut = source === "ai" ? (usage.outputTokens ?? Math.ceil(written.rawChars / 4)) : 0;
    const metered = { ...base, tokensIn, tokensOut, usage: meters, costUsd: usd, lines: written.lines };

    const checked = validateSpec(written.spec);
    if (!checked.ok) {
      const error = checked.errors.slice(0, 5).join("; ");
      await finish("failed", { error, tokens_in: tokensIn, tokens_out: tokensOut }, usd);
      return { ...metered, status: "failed", styleLabel, buildMs: Date.now() - started, error };
    }
    // Auto-fix UI best-practice violations (contrast, accessible names, …) before publishing.
    const ruled = applyUiRules(checked.spec);
    const label = source === "archive" ? styleLabel : (checked.styleLabel ?? styleLabel);
    let spec: Record<string, unknown> = ruled.spec as unknown as Record<string, unknown>;
    if (pick) spec = { ...spec, brief: briefOf(pick) };
    // A replay keeps the original's brief (so the picker still avoids repeats) and says where it came from.
    if (archived) spec = { ...spec, ...(archived.spec.brief ? { brief: archived.spec.brief } : {}), archivedFrom: archived.id };
    // The card shows how long the AI took to build it, not how long the replay took.
    const buildMs = archived?.build_ms ?? Date.now() - started;
    await finish("done", { spec, style_label: label, tokens_in: tokensIn, tokens_out: tokensOut, ...(archived ? { build_ms: buildMs } : {}) }, usd);
    return { ...metered, status: "done", styleLabel: label, buildMs: archived ? Date.now() - started : buildMs, uiRules: ruled.report, script: (ruled.spec as { script?: ScriptStep[] }).script ?? [] };
  } catch (err) {
    // streamText reports provider errors (e.g. a gateway 403) via onError; prefer that message.
    const cause = (streamError ?? err) as { statusCode?: number; message?: string };
    const error = signal.aborted
      ? `aborted: ${String((signal.reason as Error)?.message ?? signal.reason)}`
      : `${cause.statusCode ?? ""} ${String(cause.message ?? cause)}`.trim().slice(0, 500);
    await finish("failed", { error });
    return { ...base, status: "failed", styleLabel, tokensIn: 0, tokensOut: 0, costUsd: 0, buildMs: Date.now() - started, lines: 0, error };
  }
}
