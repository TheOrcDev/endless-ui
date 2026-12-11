"use client";

import type { Spec } from "@json-render/core";
import { useEffect, useMemo, useState } from "react";

import { SpecView } from "@/components/specimen/spec-view";

export interface BakeoffResults {
  createdAt: string;
  setups: string[];
  briefs: { brief: number; component: string; style: string; mode: string; prompt: string }[];
  runs: { setup: string; brief: number; ok: boolean; ms: number; usd?: number; error?: string; spec?: Spec }[];
  summary: Record<string, unknown>[];
}

/** Stable per-run shuffle, so the letters don't move on reload. */
function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const next = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0), h / 2 ** 32);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function BlindReview({ run, runs, results }: { run: string; runs: string[]; results: BakeoffResults }) {
  const key = `bakeoff-scores:${run}`;
  const [scores, setScores] = useState<Record<string, number>>({});
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    // Scores live in this browser only; read them after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScores(JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, number>);
  }, [key]);
  const rate = (id: string, n: number) => {
    const next = { ...scores, [id]: n };
    setScores(next);
    localStorage.setItem(key, JSON.stringify(next));
  };

  const perSetup = useMemo(
    () =>
      results.setups.map((setup) => {
        const rated = results.runs.filter((r) => r.setup === setup && scores[`${r.brief}:${r.setup}`]);
        const avg = rated.length ? rated.reduce((a, r) => a + scores[`${r.brief}:${r.setup}`], 0) / rated.length : null;
        return { setup, rated: rated.length, avg };
      }),
    [results, scores],
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Run
          <select className="rounded border px-2 py-1" value={run} onChange={(e) => (window.location.search = `?run=${e.target.value}`)}>
            {runs.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <span className="text-muted-foreground">
          Score every output 1–5 for how good it looks in its style, then reveal. {Object.keys(scores).length} scored.
        </span>
        <button type="button" className="rounded border px-3 py-1 font-medium" onClick={() => setReveal((r) => !r)}>
          {reveal ? "Hide models" : "Reveal models"}
        </button>
      </div>

      {reveal && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-1">Setup</th>
              <th>Your average</th>
              <th>Scored</th>
              {Object.keys(results.summary[0] ?? {})
                .filter((k) => k !== "setup")
                .map((k) => (
                  <th key={k}>{k}</th>
                ))}
            </tr>
          </thead>
          <tbody>
            {perSetup.map((s, i) => (
              <tr key={s.setup} className="border-b">
                <td className="py-1 font-medium">{s.setup}</td>
                <td>{s.avg === null ? "—" : s.avg.toFixed(2)}</td>
                <td>{s.rated}</td>
                {Object.entries(results.summary[i] ?? {})
                  .filter(([k]) => k !== "setup")
                  .map(([k, v]) => (
                    <td key={k}>{String(v)}</td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {results.briefs.map((b) => {
        const outputs = shuffled(
          results.runs.filter((r) => r.brief === b.brief),
          `${run}:${b.brief}`,
        );
        return (
          <section key={b.brief} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold">
              Brief {b.brief + 1}: {b.component} · {b.style} · {b.mode}
            </h2>
            <p className="text-xs text-muted-foreground">{b.prompt}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {outputs.map((r, i) => {
                const id = `${r.brief}:${r.setup}`;
                return (
                  <div key={id} className="flex flex-col gap-2 rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">
                        {String.fromCharCode(65 + i)}
                        {reveal && <span className="ml-2 font-normal text-muted-foreground">{r.setup} · {(r.ms / 1000).toFixed(1)} s · ${(r.usd ?? 0).toFixed(4)}</span>}
                      </span>
                      <span className="flex gap-1" role="group" aria-label={`Score output ${String.fromCharCode(65 + i)}`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button key={n} type="button" aria-pressed={scores[id] === n} className={`size-6 rounded border ${scores[id] === n ? "bg-foreground text-background" : ""}`} onClick={() => rate(id, n)}>
                            {n}
                          </button>
                        ))}
                      </span>
                    </div>
                    {r.ok && r.spec ? <SpecView spec={r.spec} /> : <p className="text-xs text-destructive">Invalid output: {r.error}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
