/**
 * S1.1 spike: two independent Realtime subscribers watch the finished-blocks
 * query; we insert rows and measure insert → delivery latency for each.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const ROUNDS = Number(process.env.ROUNDS ?? 8);

async function main() {
  const { createRealtime } = await import("@neon/realtime/server");
  const { drizzleAdapter } = await import("@neon/realtime-drizzle");
  const { inArray } = await import("drizzle-orm");
  const { getDb, schema } = await import("../../lib/db/client");
  const { feedBlocksQuery } = await import("../../lib/feed/queries");
  const { liveParsers } = await import("../../lib/realtime/parsers");

  const db = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  const mk = () =>
    createRealtime({
      secret: process.env.NEON_REALTIME_SECRET!,
      db,
      url: process.env.NEON_REALTIME_URL!,
      adapter: drizzleAdapter(),
      parsers: liveParsers,
      debugMode: true,
    });
  const clients = [mk(), mk()];

  const seen = new Map<number, number[]>(); // block id -> per-subscriber delivery timestamps
  const subs = await Promise.all(clients.map((c) => c.subscribe(feedBlocksQuery())));
  let connectedAt = 0;
  const t0 = performance.now();
  await Promise.all(
    subs.map(
      (s, i) =>
        new Promise<void>((resolve, reject) => {
          s.onChange(({ data, status, error }) => {
            if (error) reject(error);
            if (status === "live") resolve();
            for (const row of data ?? []) {
              const arr = seen.get(row.id) ?? [];
              if (arr[i] === undefined) arr[i] = performance.now();
              seen.set(row.id, arr);
            }
          });
        }),
    ),
  );
  connectedAt = performance.now() - t0;
  console.log(`both subscribers live in ${connectedAt.toFixed(0)} ms`);

  const latencies: number[][] = [[], []];
  const ids: number[] = [];
  for (let r = 0; r < ROUNDS; r++) {
    const start = performance.now();
    const [row] = await getDb()
      .insert(schema.blocks)
      .values({ status: "done", component: "spike", style: "spike", prompt: "spike", model: "spike", spec: { r } })
      .returning({ id: schema.blocks.id });
    ids.push(row.id);
    const deadline = start + 10_000;
    while (performance.now() < deadline) {
      const arr = seen.get(row.id);
      if (arr && arr[0] !== undefined && arr[1] !== undefined) break;
      await new Promise((r) => setTimeout(r, 5));
    }
    const arr = seen.get(row.id) ?? [];
    arr.forEach((t, i) => latencies[i].push(t - start));
    console.log(`round ${r + 1}: sub A ${(arr[0]! - start).toFixed(0)} ms, sub B ${(arr[1]! - start).toFixed(0)} ms (includes HTTP insert)`);
  }

  const p = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];
  for (const [i, xs] of latencies.entries()) {
    console.log(`subscriber ${"AB"[i]}: p50 ${p(xs, 0.5).toFixed(0)} ms, max ${Math.max(...xs).toFixed(0)} ms`);
  }

  await getDb().delete(schema.blocks).where(inArray(schema.blocks.id, ids));
  clients.forEach((c) => c.close());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
