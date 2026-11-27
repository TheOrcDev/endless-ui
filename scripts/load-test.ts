/**
 * S5.3 subscriber load test. Opens N independent Realtime clients (one
 * WebSocket each) on the patch stream (Q2 — the per-block traffic every
 * viewer receives), generates one replay block, and measures how many
 * clients connect, how fast the block's patch lines reach them, and errors.
 * Steps up through the given levels and stops early if >10% of clients fail.
 *
 *   pnpm tsx scripts/load-test.ts 100 300 600 1000
 */
import { config } from "dotenv";
import WebSocket from "ws";

config({ path: ".env.local", quiet: true });

const pct = (xs: number[], q: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))] : NaN);

async function main() {
  const levels = process.argv.slice(2).map(Number).filter(Boolean);
  const { createRealtime } = await import("@neon/realtime/server");
  const { createRealtimeClient } = await import("@neon/realtime/client");
  const { drizzleAdapter } = await import("@neon/realtime-drizzle");
  const { buildingPatchesQuery } = await import("../lib/feed/queries");
  const { liveParsers } = await import("../lib/realtime/parsers");
  const { generateBlock } = await import("../lib/generator/generate-block");

  const dbName = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  const sealer = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: dbName, adapter: drizzleAdapter() });
  const results: Record<string, unknown>[] = [];

  for (const n of levels.length ? levels : [100, 300, 600, 1000]) {
    let bytes = 0;
    const events = new Map<string, number>();
    const codes = new Map<string, number>();
    const sealed = await sealer.seal({ query: buildingPatchesQuery() });
    const clients = Array.from({ length: n }, () =>
      createRealtimeClient({
        url: process.env.NEON_REALTIME_URL!,
        parsers: liveParsers,
        logLevel: (process.env.LT_LOG as "info" | "debug") ?? "info",
        logger: (e) => {
          events.set(e.event, (events.get(e.event) ?? 0) + 1);
          const code = (e as { code?: string }).code;
          if (code) codes.set(code, (codes.get(code) ?? 0) + 1);
        },
        webSocketFactory: (url, protocols) => {
          const ws = new WebSocket(url, protocols);
          ws.on("message", (d: Buffer) => (bytes += d.length));
          return ws as unknown as globalThis.WebSocket;
        },
      }),
    );
    const live = new Array<boolean>(n).fill(false);
    const errors: string[] = [];
    const firstSeen = new Array<number>(n).fill(0);
    let target: number | undefined;
    let startedAt = 0;
    const subs = clients.map((c, i) => {
      const sub = c.subscribe(sealed);
      sub.onChange(({ status, error, data }) => {
        if (status === "live") live[i] = true;
        if (error && errors.length < 2000) errors.push(String(error.message ?? error).slice(0, 80));
        if (target !== undefined && !firstSeen[i] && data?.some((r) => r.block_id === target)) firstSeen[i] = Date.now() - startedAt;
      });
      return sub;
    });

    const t0 = Date.now();
    while (Date.now() - t0 < 45_000 && live.filter(Boolean).length < n && errors.length < n) await new Promise((r) => setTimeout(r, 250));
    const connectMs = Date.now() - t0;
    const liveCount = live.filter(Boolean).length;
    bytes = 0;

    // One block: clients must see its first patch line while it builds.
    startedAt = Date.now();
    const gen = generateBlock({ modelId: "replay" });
    // The block id is only known once the row exists; poll for it.
    const { getDb, schema } = await import("../lib/db/client");
    const { desc, eq } = await import("drizzle-orm");
    while (target === undefined && Date.now() - startedAt < 5_000) {
      const [row] = await getDb().select({ id: schema.blocks.id }).from(schema.blocks).where(eq(schema.blocks.status, "building")).orderBy(desc(schema.blocks.id)).limit(1);
      if (row) target = row.id;
      else await new Promise((r) => setTimeout(r, 50));
    }
    const statusAtBlock = new Map<string, number>();
    subs.forEach((s) => statusAtBlock.set(s.getSnapshot().status, (statusAtBlock.get(s.getSnapshot().status) ?? 0) + 1));
    const r = await gen;
    await new Promise((res) => setTimeout(res, 4_000));
    const seen = firstSeen.filter(Boolean);
    const row = {
      subscribers: n,
      live: liveCount,
      connectSec: +(connectMs / 1000).toFixed(1),
      errors: errors.length,
      topError: errors[0] ?? "",
      sawBlock: seen.length,
      firstPatchP50ms: pct(seen, 0.5),
      firstPatchP95ms: pct(seen, 0.95),
      blockMs: r.buildMs,
      mbForBlock: +(bytes / 1e6).toFixed(1),
    };
    results.push(row);
    console.log(JSON.stringify(row));
    console.log("  diag " + JSON.stringify({ statusAtBlock: Object.fromEntries(statusAtBlock), events: Object.fromEntries(events), codes: Object.fromEntries(codes) }));
    subs.forEach((s) => s.unsubscribe());
    clients.forEach((c) => c.close());
    await new Promise((res) => setTimeout(res, 3_000));
    if (liveCount < n * 0.9) {
      console.log(`stopping: only ${liveCount}/${n} clients got live`);
      break;
    }
  }
  console.table(results);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
