/**
 * S5.2 model bake-off (and S1.2 "AI Gateway hello"): stream real specimen
 * prompts through candidate models on the Neon AI Gateway — no database
 * writes — and score speed and validity.
 *
 *   pnpm tsx scripts/model-bench.ts [runsPerModel] [model ...]
 *   e.g. pnpm tsx scripts/model-bench.ts 10 claude-haiku-5-5 gpt-5-mini gemini-3-flash
 *
 * Targets (PLAN.md): < 10 s per block, > 90% valid.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const DEFAULT_MODELS = ["claude-haiku-5-5", "gpt-5-mini", "gemini-3-flash"];

async function main() {
  const [runsArg, ...modelArgs] = process.argv.slice(2);
  const runs = Number(runsArg ?? 5) || 5;
  const models = modelArgs.length ? modelArgs : DEFAULT_MODELS;

  const { streamText } = await import("ai");
  const { languageModel } = await import("../lib/ai/model");
  const { mulberry32, pickNext } = await import("../lib/generator/deck/pick");
  const { buildUserPrompt, SYSTEM_PROMPT } = await import("../lib/generator/prompt");
  const { compileLines } = await import("../lib/ai/spec-stream");
  const { validateSpec } = await import("../lib/generator/validate");
  const { applyUiRules, summarizeReport } = await import("../lib/ui-rules/rules");

  const rows: Record<string, unknown>[] = [];
  for (const model of models) {
    const rng = mulberry32(42); // same prompts for every model
    const history: { component: string; style: string }[] = [];
    const results: { ok: boolean; ms: number; ttft: number; out: number; scriptSteps: number; uiFixed: number; uiAdvisory: number; uiNote?: string; error?: string }[] = [];
    for (let i = 0; i < runs; i++) {
      const pick = pickNext(history, rng);
      history.unshift({ component: pick.component.id, style: pick.styleId });
      const t0 = Date.now();
      let ttft = 0;
      let text = "";
      let streamError: unknown;
      try {
        const res = streamText({ model: languageModel(model), system: SYSTEM_PROMPT, prompt: buildUserPrompt(pick), maxOutputTokens: 8000, abortSignal: AbortSignal.timeout(60_000), onError: ({ error }) => void (streamError = error) });
        for await (const chunk of res.textStream) {
          if (!ttft) ttft = Date.now() - t0;
          text += chunk;
        }
        const usage = await res.usage;
        const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("{"));
        const v = validateSpec(compileLines(lines));
        const ui = v.ok ? applyUiRules(v.spec).report : null;
        results.push({ ok: v.ok, ms: Date.now() - t0, ttft, out: usage.outputTokens ?? 0, scriptSteps: v.ok ? v.script.length : 0, uiFixed: ui?.fixed.length ?? 0, uiAdvisory: ui?.advisories.length ?? 0, uiNote: ui ? summarizeReport(ui) : undefined, error: v.ok ? undefined : v.errors[0] });
      } catch (err) {
        const cause = (streamError ?? err) as { statusCode?: number; message?: string };
        results.push({ ok: false, ms: Date.now() - t0, ttft, out: 0, scriptSteps: 0, uiFixed: 0, uiAdvisory: 0, error: `${cause.statusCode ?? ""} ${String(cause.message ?? cause)}`.trim().slice(0, 200) });
      }
      const r = results.at(-1)!;
      console.log(`${model} #${i + 1} ${pick.component.id}/${pick.styleId}: ${r.ok ? "valid" : "INVALID"} ${r.ms} ms (ttft ${r.ttft} ms)${r.error ? ` — ${r.error}` : ""}${r.uiNote ? ` [ui rules — ${r.uiNote}]` : ""}`);
      if (r.error?.includes("not enabled on this account") || r.error?.includes("403")) break; // no gateway access
    }
    const ok = results.filter((r) => r.ok);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
    rows.push({
      model,
      runs: results.length,
      validRate: results.length ? +(ok.length / results.length).toFixed(2) : 0,
      avgMs: avg(ok.map((r) => r.ms)),
      avgTtftMs: avg(ok.map((r) => r.ttft)),
      tokPerSec: avg(ok.map((r) => (r.out / Math.max(1, r.ms - r.ttft)) * 1000)),
      avgScriptSteps: avg(ok.map((r) => r.scriptSteps)),
      uiFixedBlocks: ok.filter((r) => r.uiFixed > 0).length,
      uiAdvisoryBlocks: ok.filter((r) => r.uiAdvisory > 0).length,
    });
  }
  console.table(rows);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
