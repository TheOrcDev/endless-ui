import { type LanguageModel, streamText } from "ai";
import { desc, eq, inArray, sql } from "drizzle-orm";

import { generationModelId, isReplay, languageModel } from "@/lib/ai/model";
import { FIXTURE_SPECIMENS, type FixtureSpecimen } from "@/lib/catalog/fixtures/specimens";
import type { ScriptStep } from "@/lib/agent/script";
import { getDb, schema } from "@/lib/db/client";
import { applyUiRules, type UiRulesReport } from "@/lib/ui-rules/rules";

import { addUsageSql } from "./budget";
import { COMPONENT_BY_ID } from "./deck/components";
import { type Pick, pickNext, type RecentBlock, type Rng } from "./deck/pick";
import { writePatchesFromStream } from "./patch-writer";
import { briefOf, buildCopyPrompt, buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { validateSpec } from "./validate";

export const BLOCK_TIMEOUT_MS = 45_000;
const MAX_OUTPUT_TOKENS = 8_000;

export interface GenerateResult {
  blockId: number;
  status: "done" | "failed";
  component: string;
  style: string;
  styleLabel: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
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
}

async function recentBlocks(limit = 30): Promise<RecentBlock[]> {
  return getDb()
    .select({
      component: schema.blocks.component,
      style: schema.blocks.style,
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

/**
 * Generate one specimen end to end: pick → insert `building` row → stream
 * patches → validate → finalize as `done` (or `failed`). Patches are removed
 * in the same transaction that publishes the final spec.
 */
export async function generateBlock(opts: GenerateOptions = {}): Promise<GenerateResult> {
  const rng = opts.rng ?? Math.random;
  const modelId = opts.modelId ?? generationModelId();
  const db = getDb();
  const recent = await recentBlocks();

  let component: string;
  let style: string;
  let styleLabel: string;
  let copyPrompt: string;
  let userPrompt: string;
  let fixture: FixtureSpecimen | undefined;
  let pick: Pick | undefined;
  if (isReplay(modelId)) {
    fixture = pickFixture(recent, rng);
    component = fixture.component;
    style = fixture.style;
    styleLabel = fixture.styleLabel;
    copyPrompt = fixture.prompt;
    userPrompt = `COMPONENT — ${COMPONENT_BY_ID.get(fixture.component)?.name ?? fixture.component}\nSTYLE — ${fixture.styleLabel}`;
  } else {
    const p = pickNext(recent, rng);
    pick = p;
    component = p.component.id;
    style = p.styleId;
    styleLabel = p.styleLabel;
    copyPrompt = buildCopyPrompt(p);
    userPrompt = buildUserPrompt(p);
  }

  const [row] = await db
    .insert(schema.blocks)
    .values({ status: "building", component, style, style_label: styleLabel, prompt: copyPrompt, model: modelId })
    .returning({ id: schema.blocks.id });
  const blockId = row.id;
  const started = Date.now();

  const timeout = AbortSignal.timeout(BLOCK_TIMEOUT_MS);
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;

  const finish = async (status: "done" | "failed", patch: Partial<typeof schema.blocks.$inferInsert>) => {
    // Replay blocks are free; real model usage counts against the daily budget.
    const tokens = isReplay(modelId) ? 0 : (patch.tokens_in ?? 0) + (patch.tokens_out ?? 0);
    await db.batch([
      db.update(schema.blocks).set({ status, build_ms: Date.now() - started, ...patch }).where(eq(schema.blocks.id, blockId)),
      db.delete(schema.blockPatches).where(eq(schema.blockPatches.block_id, blockId)),
      db.update(schema.generator).set({ last_block_at: sql`now()` }).where(eq(schema.generator.id, 1)),
      db.execute(addUsageSql(tokens)),
    ]);
  };

  let streamError: unknown;
  try {
    const result = streamText({
      onError: ({ error }) => void (streamError = error),
      model: opts.model ?? languageModel(modelId, fixture),
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: signal,
      providerOptions: { anthropic: { effort: "low" } },
    });
    const written = await writePatchesFromStream(blockId, result.textStream, { onFlush: opts.onProgress });
    const usage = await result.usage;
    const tokensIn = usage.inputTokens ?? 0;
    const tokensOut = usage.outputTokens ?? Math.ceil(written.rawChars / 4);

    const checked = validateSpec(written.spec);
    if (!checked.ok) {
      const error = checked.errors.slice(0, 5).join("; ");
      await finish("failed", { error, tokens_in: tokensIn, tokens_out: tokensOut });
      return { blockId, status: "failed", component, style, styleLabel, model: modelId, tokensIn, tokensOut, buildMs: Date.now() - started, lines: written.lines, error };
    }
    // Auto-fix UI best-practice violations (contrast, accessible names, …) before publishing.
    const ruled = applyUiRules(checked.spec);
    const label = checked.styleLabel ?? styleLabel;
    const spec = pick ? { ...ruled.spec, brief: briefOf(pick) } : ruled.spec;
    await finish("done", { spec, style_label: label, tokens_in: tokensIn, tokens_out: tokensOut });
    return { blockId, status: "done", component, style, styleLabel: label, model: modelId, tokensIn, tokensOut, buildMs: Date.now() - started, lines: written.lines, uiRules: ruled.report, script: (ruled.spec as { script?: ScriptStep[] }).script ?? [] };
  } catch (err) {
    // streamText reports provider errors (e.g. a gateway 403) via onError; prefer that message.
    const cause = (streamError ?? err) as { statusCode?: number; message?: string };
    const error = signal.aborted
      ? `aborted: ${String((signal.reason as Error)?.message ?? signal.reason)}`
      : `${cause.statusCode ?? ""} ${String(cause.message ?? cause)}`.trim().slice(0, 500);
    await finish("failed", { error });
    return { blockId, status: "failed", component, style, styleLabel, model: modelId, tokensIn: 0, tokensOut: 0, buildMs: Date.now() - started, lines: 0, error };
  }
}
