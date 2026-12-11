/**
 * Model bake-off: stream the same specimen briefs through candidate setups
 * on the Neon AI Gateway, with exactly the request production sends (cached
 * system prompt, effort, output format), and score validity, speed and cost.
 * No database writes. Each run is saved for the blind review at /dev/bakeoff.
 *
 *   pnpm tsx scripts/model-bench.ts [briefs] [setup ...]
 *   setup = <model>[@<effort>][+compact], e.g.
 *   pnpm tsx scripts/model-bench.ts 20 claude-opus-5-5@low claude-haiku-5-5@medium claude-haiku-5-5@medium+compact
 *
 * Needs NEON_AI_GATEWAY_BASE_URL / NEON_AI_GATEWAY_TOKEN for a branch with
 * AI Gateway enabled (production's, if the dev org has no credits).
 * Targets: < 10 s per block, ≥ 95 % valid, then compare looks blind.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const DEFAULT_SETUPS = [
  "claude-opus-5-5@low", // today's production setup
  "claude-sonnet-5-5@low",
  "claude-sonnet-5-5@medium",
  "claude-haiku-5-5@low",
  "claude-haiku-5-5@medium",
  "claude-haiku-5-5@medium+compact",
];
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
type Effort = (typeof EFFORTS)[number];

function parseSetup(s: string): { label: string; model: string; effort: Effort; format: "jsonl" | "compact" } {
  const [head, fmt] = s.split("+");
  const [model, effort = "low"] = head.split("@");
  if (!EFFORTS.includes(effort as Effort)) throw new Error(`unknown effort in ${s}`);
  if (fmt && fmt !== "compact") throw new Error(`unknown format in ${s}`);
  return { label: s, model, effort: effort as Effort, format: fmt === "compact" ? "compact" : "jsonl" };
}

async function main() {
  const [briefsArg, ...setupArgs] = process.argv.slice(2);
  const briefs = Number(briefsArg ?? 20) || 20;
  const setups = (setupArgs.length ? setupArgs : DEFAULT_SETUPS).map(parseSetup);

  const { streamText } = await import("ai");
  const { languageModel } = await import("../lib/ai/model");
  const { costUsd, usageBreakdown } = await import("../lib/ai/pricing");
  const { createCompactTranslator } = await import("../lib/ai/compact-format");
  const { compileLines } = await import("../lib/ai/spec-stream");
  const { mulberry32, pickNext } = await import("../lib/generator/deck/pick");
  const { generationCallOptions } = await import("../lib/generator/generate-block");
  const { buildCopyPrompt, buildUserPrompt } = await import("../lib/generator/prompt");
  const { validateSpec } = await import("../lib/generator/validate");
  const { applyUiRules, summarizeReport } = await import("../lib/ui-rules/rules");

  // The same briefs, in the same order, for every setup.
  const rng = mulberry32(42);
  const history: { component: string; style: string }[] = [];
  const picks = Array.from({ length: briefs }, () => {
    const p = pickNext(history, rng);
    history.unshift({ component: p.component.id, style: p.styleId });
    return p;
  });

  const dir = path.join(".bakeoff", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(dir, { recursive: true });
  const runs: Record<string, unknown>[] = [];
  const rows: Record<string, unknown>[] = [];

  for (const setup of setups) {
    const results: { ok: boolean; ms: number; out: number; cacheRead: number; usd: number }[] = [];
    for (const [i, pick] of picks.entries()) {
      const t0 = Date.now();
      let ttft = 0;
      let text = "";
      let streamError: unknown;
      let run: Record<string, unknown> = { setup: setup.label, brief: i };
      try {
        const res = streamText({
          model: languageModel(setup.model),
          ...generationCallOptions({ format: setup.format, effort: setup.effort }),
          prompt: buildUserPrompt(pick, setup.format),
          abortSignal: AbortSignal.timeout(60_000),
          onError: ({ error }) => void (streamError = error),
        });
        for await (const chunk of res.textStream) {
          if (!ttft) ttft = Date.now() - t0;
          text += chunk;
        }
        const meters = usageBreakdown(await res.usage);
        const usd = costUsd(setup.model, meters);
        const raw = text.split("\n").map((l) => l.trim()).filter(Boolean);
        const translate = setup.format === "compact" ? createCompactTranslator() : null;
        const lines = translate ? raw.flatMap(translate) : raw.filter((l) => l.startsWith("{"));
        const v = validateSpec(compileLines(lines));
        const ui = v.ok ? applyUiRules(v.spec) : null;
        run = { ...run, ok: v.ok, ms: Date.now() - t0, ttft, usage: meters, usd, error: v.ok ? undefined : v.errors[0], ui: ui ? summarizeReport(ui.report) : undefined, scriptSteps: v.ok ? v.script.length : 0, spec: ui?.spec, styleLabel: v.ok ? v.styleLabel : undefined };
        results.push({ ok: v.ok, ms: Date.now() - t0, out: meters.output, cacheRead: meters.cacheRead, usd });
      } catch (err) {
        const cause = (streamError ?? err) as { statusCode?: number; message?: string };
        run = { ...run, ok: false, ms: Date.now() - t0, error: `${cause.statusCode ?? ""} ${String(cause.message ?? cause)}`.trim().slice(0, 200) };
        results.push({ ok: false, ms: Date.now() - t0, out: 0, cacheRead: 0, usd: 0 });
      }
      runs.push(run);
      const r = results.at(-1)!;
      console.log(`${setup.label} #${i + 1} ${pick.component.id}/${pick.styleId}: ${run.ok ? "valid" : "INVALID"} ${r.ms} ms, ${r.out} out, cache read ${r.cacheRead}, $${r.usd.toFixed(4)}${run.error ? ` — ${run.error}` : ""}`);
      if (String(run.error ?? "").includes("403")) break; // no gateway access
    }
    const ok = results.filter((r) => r.ok);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const spent = results.reduce((a, r) => a + r.usd, 0);
    rows.push({
      setup: setup.label,
      runs: results.length,
      validRate: results.length ? +(ok.length / results.length).toFixed(2) : 0,
      avgMs: Math.round(avg(ok.map((r) => r.ms))),
      avgOut: Math.round(avg(ok.map((r) => r.out))),
      cachedFrom2nd: results.slice(1).every((r) => r.cacheRead > 0),
      usdPerValid: ok.length ? +(spent / ok.length).toFixed(5) : null,
      usdPerHourAt300: ok.length ? +((spent / ok.length) * 300).toFixed(2) : null,
    });
  }

  const briefsOut = picks.map((p, i) => ({ brief: i, component: p.component.id, style: p.styleLabel, mode: p.mode, prompt: buildCopyPrompt(p) }));
  writeFileSync(path.join(dir, "results.json"), JSON.stringify({ createdAt: new Date().toISOString(), setups: setups.map((s) => s.label), briefs: briefsOut, runs, summary: rows }, null, 2));
  console.table(rows);
  console.log(`\nSaved ${dir}/results.json. Review blind with \`pnpm dev\` at /dev/bakeoff?run=${path.basename(dir)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
