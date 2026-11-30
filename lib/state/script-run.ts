/**
 * The AI's interaction script, played once for everyone. The generator owns
 * the clock: it writes the current step into the block's `$script` row
 * (`block_state`), every viewer receives it through Neon Realtime and
 * performs that step with UI SDK's agent bridge in their own page, so all
 * tabs show the same step at the same moment (± Realtime latency).
 *
 * Up to three recently-seen viewers are named reporters: their tabs POST the
 * values each step produced, so people who arrive later still see the
 * script's result. A person's own change cancels the run for everyone.
 */
import { sql } from "drizzle-orm";

import type { ScriptStep } from "@/lib/agent/script";
import { getDb } from "@/lib/db/client";
import { publicId } from "@/lib/presence/identity";

import { type ScriptRun, setRun } from "./store";

/** Pause before the first step, so the finished specimen settles on screen. */
export const SCRIPT_START_DELAY_MS = 1_200;
/** Gap between steps (time to see each change land). */
export const SCRIPT_STEP_GAP_MS = 900;
// Three, because the most recent heartbeat can belong to a tab that just closed.
const REPORTERS = 3;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

/** Public ids of the viewers who sent a heartbeat most recently. */
async function pickReporters(): Promise<string[]> {
  const res = await getDb().execute<{ viewer_id: string }>(
    sql`select viewer_id from heartbeats where seen_at > now() - interval '60 seconds' order by seen_at desc limit ${REPORTERS}`,
  );
  return res.rows.map((r) => publicId(r.viewer_id));
}

export interface PlayOptions {
  signal?: AbortSignal;
  startDelayMs?: number;
  stepGapMs?: number;
  log?: (msg: string) => void;
}

/** Play a finished block's script for everyone. Resolves when it's done or cancelled. */
export async function playScript(blockId: number, steps: ScriptStep[], opts: PlayOptions = {}): Promise<ScriptRun["status"]> {
  if (!steps.length) return "done";
  const n = steps.length;
  const rep = await pickReporters().catch(() => []);
  await setRun(blockId, { status: "starting", step: -1, n, rep }, { create: true });
  await sleep(opts.startDelayMs ?? SCRIPT_START_DELAY_MS, opts.signal);
  for (let step = 0; step < n; step++) {
    if (opts.signal?.aborted) break;
    if (!(await setRun(blockId, { status: "playing", step, n, rep }))) return "cancelled";
    await sleep(opts.stepGapMs ?? SCRIPT_STEP_GAP_MS, opts.signal);
  }
  return (await setRun(blockId, { status: "done", step: n, n, rep })) ? "done" : "cancelled";
}
