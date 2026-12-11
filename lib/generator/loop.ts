import { generationModelId, isReplay } from "@/lib/ai/model";
import { playScript } from "@/lib/state/script-run";

import { archiveTurn } from "./archive";
import { checkBudget } from "./budget";
import { BLOCK_TIMEOUT_MS, generateBlock, type GenerateResult, recentBlocks } from "./generate-block";
import { housekeeping } from "./housekeeping";
import { type Lease, releaseLease, renewLease } from "./lease";
import { viewerCount } from "./viewers";

/** Target start-to-start spacing between specimens. */
export function cadenceMs(): number {
  const n = Number(process.env.GENERATION_CADENCE_MS ?? 12_000);
  return Number.isFinite(n) && n >= 2_000 ? n : 12_000;
}
/** Always leave a finished specimen on screen at least this long. */
export const MIN_GAP_MS = 3_000;
/** Seconds the hosting function may run (keep in sync with route maxDuration). */
export const LOOP_MAX_DURATION_S = 300;

export type StopReason = "time" | "lost-lease" | "no-viewers" | "paused" | "aborted";

/** After this many failed AI blocks in a row (gateway down, credits gone…), rest the AI and replay the archive. */
export const AI_FAILURES_BEFORE_REST = 3;
export const AI_REST_MS = 5 * 60_000;

/**
 * The next block's source. The archive is free, so it covers every case
 * where the AI can't or shouldn't run, and takes its regular turn otherwise.
 * Pure, for tests.
 */
export function chooseSource(s: { aiAllowed: boolean; resting: boolean; archiveTurn: boolean }): "ai" | "archive" {
  return !s.aiAllowed || s.resting || s.archiveTurn ? "archive" : "ai";
}

// Per instance: a later invocation elsewhere just tries the AI again.
let aiFailures = 0;
let aiRestUntil = 0;

/** Track consecutive AI failures; returns true when the AI should start resting. */
export function noteAiResult(status: "done" | "failed", now = Date.now()): boolean {
  if (status === "done") {
    aiFailures = 0;
    return false;
  }
  aiFailures++;
  if (aiFailures < AI_FAILURES_BEFORE_REST) return false;
  aiFailures = 0;
  aiRestUntil = now + AI_REST_MS;
  return true;
}
export const aiResting = (now = Date.now()) => now < aiRestUntil;

export interface LoopResult {
  blocks: GenerateResult[];
  stop: StopReason;
}

export interface LoopOptions {
  /** Wall-clock budget for this invocation (default: maxDuration − 45 s safety). */
  runForMs?: number;
  signal?: AbortSignal;
  /** Called when the loop stops because time ran out (hand off to a fresh invocation). */
  onHandoff?: () => Promise<void> | void;
  log?: (msg: string) => void;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

/**
 * Generate specimens back to back while someone is watching and this
 * invocation has time left: new AI builds while the budget allows, with
 * archive replays in between and instead of them when it doesn't.
 * Always releases the lease.
 */
export async function runLoop(lease: Lease, opts: LoopOptions = {}): Promise<LoopResult> {
  const log = opts.log ?? ((m: string) => console.log(`[generator ${lease.owner.slice(0, 8)}] ${m}`));
  const runFor = opts.runForMs ?? (Number(process.env.GENERATOR_RUN_FOR_MS) || LOOP_MAX_DURATION_S * 1000 - 45_000);
  const deadline = Date.now() + runFor;
  const blocks: GenerateResult[] = [];
  // The AI's script for each finished block plays for everyone while the next one builds.
  const scripts: Promise<unknown>[] = [];
  let stop: StopReason = "time";

  try {
    while (true) {
      if (opts.signal?.aborted) {
        stop = "aborted";
        break;
      }
      // Need room for a whole block (worst case: its timeout) before the deadline.
      if (Date.now() + BLOCK_TIMEOUT_MS > deadline) {
        stop = "time";
        break;
      }
      if (!(await renewLease(lease))) {
        stop = "lost-lease";
        break;
      }
      if ((await viewerCount()) === 0) {
        stop = "no-viewers";
        break;
      }
      const budget = await checkBudget();
      // `paused` is the kill switch: nothing runs, not even the archive.
      if (budget.paused) {
        stop = "paused";
        break;
      }

      const started = Date.now();
      const recent = await recentBlocks();
      // Replay mode (no model configured) streams fixtures; the archive only stands in for a real model.
      const source = isReplay(generationModelId())
        ? "ai"
        : chooseSource({ aiAllowed: budget.allowed, resting: aiResting(), archiveTurn: archiveTurn(recent.map((b) => b.model ?? "")) });
      const r = await generateBlock({ signal: opts.signal, onProgress: () => void renewLease(lease), source, recent });
      blocks.push(r);
      if (r.source === "ai" && !opts.signal?.aborted && noteAiResult(r.status)) {
        log(`${AI_FAILURES_BEFORE_REST} AI blocks failed in a row; replaying the archive for ${AI_REST_MS / 60_000} min`);
      }
      // One structured line per block (searchable in Vercel logs).
      console.log(
        JSON.stringify({
          evt: "block",
          owner: lease.owner.slice(0, 8),
          id: r.blockId,
          status: r.status,
          source: r.source,
          component: r.component,
          style: r.style,
          model: r.model,
          ms: r.buildMs,
          tokens_in: r.tokensIn,
          tokens_out: r.tokensOut,
          no_cache_in: r.usage?.inputNoCache,
          cache_read: r.usage?.cacheRead,
          cache_write: r.usage?.cacheWrite,
          reasoning: r.usage?.reasoning,
          usd: r.costUsd ? +r.costUsd.toFixed(5) : 0,
          usd_today: budget.costTodayUsd + r.costUsd,
          ai_allowed: budget.allowed,
          lines: r.lines,
          error: r.error,
          ui_fixed: r.uiRules?.fixed,
          ui_advisory: r.uiRules?.advisories,
        }),
      );
      if (r.status === "done" && r.script?.length) {
        scripts.push(playScript(r.blockId, r.script, { signal: opts.signal }).catch((err) => log(`script for #${r.blockId} failed: ${String(err)}`)));
      }
      await housekeeping().catch((err) => log(`housekeeping failed: ${String(err)}`));

      const wait = Math.max(MIN_GAP_MS, cadenceMs() - (Date.now() - started));
      await sleep(Math.min(wait, Math.max(0, deadline - Date.now())), opts.signal);
    }
  } finally {
    await Promise.allSettled(scripts);
    await releaseLease(lease).catch(() => {});
  }
  console.log(JSON.stringify({ evt: "loop-stop", owner: lease.owner.slice(0, 8), reason: stop, blocks: blocks.length }));
  void log;
  if (stop === "time") await opts.onHandoff?.();
  return { blocks, stop };
}
