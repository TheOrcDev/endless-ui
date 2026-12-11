import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { connection } from "next/server";
import { Suspense } from "react";

import { type BakeoffResults, BlindReview } from "./blind-review";

/** Blind review of a `scripts/model-bench.ts` run (dev only): rate each brief's outputs without knowing the model. */
async function Review({ searchParams }: { searchParams: Promise<{ run?: string | string[] }> }) {
  await connection();
  const root = path.join(process.cwd(), ".bakeoff");
  const runs = existsSync(root) ? readdirSync(root).filter((d) => existsSync(path.join(root, d, "results.json"))).sort() : [];
  const wanted = (await searchParams).run;
  const run = typeof wanted === "string" && runs.includes(wanted) ? wanted : runs.at(-1);
  if (!run) return <p className="text-muted-foreground">No bake-off runs yet. Run `pnpm tsx scripts/model-bench.ts 20` first.</p>;
  const results = JSON.parse(readFileSync(path.join(root, run, "results.json"), "utf8")) as BakeoffResults;
  return <BlindReview run={run} runs={runs} results={results} />;
}

export default function BakeoffPage(props: { searchParams: Promise<{ run?: string | string[] }> }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Model bake-off — blind review</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Review searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
