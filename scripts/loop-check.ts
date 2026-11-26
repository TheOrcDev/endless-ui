/**
 * S3.7 check: keep a fake viewer alive, kick the generator once, and record
 * block start times across hand-offs. Run against a dev server started with
 * a short GENERATOR_RUN_FOR_MS so several hand-offs happen.
 *   BASE=http://localhost:4417 tsx scripts/loop-check.ts [seconds]
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const seconds = Number(process.argv[2] ?? 240);
  const base = process.env.BASE ?? "http://localhost:3000";
  const { getDb, schema } = await import("../lib/db/client");
  const { gt, sql } = await import("drizzle-orm");
  const db = getDb();
  const viewer = `loop-check-${Date.now()}`;
  const beat = () => db.execute(sql`insert into heartbeats (viewer_id, seen_at) values (${viewer}, now()) on conflict (viewer_id) do update set seen_at = now()`);
  await beat();
  const [{ maxId }] = await db.select({ maxId: sql<number>`coalesce(max(id), 0)::int` }).from(schema.blocks);

  const kick = await fetch(`${base}/api/generator/continue`, { method: "POST", headers: { "x-generator-secret": process.env.GENERATOR_SECRET ?? "" } });
  console.log("kick:", kick.status, await kick.text());

  const t0 = Date.now();
  // Drizzle queries are lazy: they only run once awaited/then-ed.
  const timer = setInterval(() => beat().then(() => undefined, console.error), 20_000);
  while (Date.now() - t0 < seconds * 1000) await new Promise((r) => setTimeout(r, 5_000));
  clearInterval(timer);
  await db.execute(sql`delete from heartbeats where viewer_id = ${viewer}`);

  const rows = await db
    .select({ id: schema.blocks.id, status: schema.blocks.status, created: schema.blocks.created_at, ms: schema.blocks.build_ms })
    .from(schema.blocks)
    .where(gt(schema.blocks.id, maxId))
    .orderBy(schema.blocks.id);
  const gaps = rows.slice(1).map((r, i) => (r.created.getTime() - rows[i].created.getTime()) / 1000);
  console.log(`blocks: ${rows.length} (${rows.filter((r) => r.status === "done").length} done)`);
  console.log("start-to-start gaps (s):", gaps.map((g) => g.toFixed(1)).join(" "));
  console.log(`max gap: ${Math.max(...gaps).toFixed(1)} s`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
