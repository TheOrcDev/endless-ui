/**
 * S1.4b: cost of one new block arriving (insert building → update done) on
 * the feed query, with 40 realistic blocks already in the window.
 * Compares ORDER BY id DESC LIMIT 40 against an unordered query.
 */
import { config } from "dotenv";
import WebSocket from "ws";

config({ path: ".env.local", quiet: true });

async function main() {
  const { createRealtime, rawSql } = await import("@neon/realtime/server");
  const { createRealtimeClient } = await import("@neon/realtime/client");
  const { drizzleAdapter } = await import("@neon/realtime-drizzle");
  const { eq, like } = await import("drizzle-orm");
  const { getDb, schema } = await import("../../lib/db/client");
  const { liveParsers } = await import("../../lib/realtime/parsers");

  const db = getDb();
  const dbName = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  const sealer = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: dbName, adapter: drizzleAdapter() });
  const spec = {
    root: "root",
    elements: Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [`el-${i}`, { type: "Button", props: { label: `Option number ${i}`, variant: "outline" }, children: [] }]),
    ),
  };
  await db.insert(schema.blocks).values(
    Array.from({ length: 40 }, (_, i) => ({ status: "done" as const, component: "spike", style: `spike-${i}`, prompt: "spike prompt text ".repeat(10), model: "replay", spec })),
  );

  const cols = "id, status, component, style, style_label, spec, prompt, model, build_ms";
  for (const variant of ["ordered", "unordered"] as const) {
    let bytes = 0;
    const client = createRealtimeClient({
      url: process.env.NEON_REALTIME_URL!,
      parsers: liveParsers,
      webSocketFactory: (url, protocols) => {
        const ws = new WebSocket(url, protocols);
        ws.on("message", (d: Buffer) => (bytes += d.length));
        return ws as unknown as globalThis.WebSocket;
      },
    });
    const sql =
      variant === "ordered"
        ? `select ${cols} from blocks where status in ('building','done') order by id desc limit 40`
        : `select ${cols} from blocks where status in ('building','done')`;
    const sub = client.subscribe(await sealer.seal({ query: rawSql<{ id: number; status: string }>(sql) }));
    await sub.awaitRows(() => true, 15_000);
    await new Promise((r) => setTimeout(r, 1000));
    const initial = bytes;
    bytes = 0;
    const [b] = await db.insert(schema.blocks).values({ status: "building", component: "spike", style: "spike-new", prompt: "spike", model: "replay" }).returning({ id: schema.blocks.id });
    await sub.awaitRows((rows) => rows.some((r) => r.id === b.id), 10_000);
    await db.update(schema.blocks).set({ status: "done", spec }).where(eq(schema.blocks.id, b.id));
    await sub.awaitRows((rows) => rows.some((r) => r.id === b.id && r.status === "done"), 10_000);
    await new Promise((r) => setTimeout(r, 1000));
    console.log(`${variant}: initial snapshot ${initial} B; one new block (insert+finish) ${bytes} B; spec size ${JSON.stringify(spec).length} B`);
    sub.unsubscribe();
    client.close();
    await db.delete(schema.blocks).where(eq(schema.blocks.id, b.id));
  }
  await db.delete(schema.blocks).where(like(schema.blocks.style, "spike%"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
