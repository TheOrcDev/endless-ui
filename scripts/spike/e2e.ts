/**
 * S1.4 spike: a block is "generated" (replay model) and streamed into
 * block_patches while a separate browser-style Realtime client compiles the
 * patches live. Measures WebSocket bytes for:
 *   (a) appending patch lines (Q2)  vs  (b) rewriting the full spec on a row.
 */
import { config } from "dotenv";
import WebSocket from "ws";

config({ path: ".env.local", quiet: true });

async function main() {
  const { createRealtime, rawSql } = await import("@neon/realtime/server");
  const { createRealtimeClient } = await import("@neon/realtime/client");
  const { drizzleAdapter } = await import("@neon/realtime-drizzle");
  const { streamText } = await import("ai");
  const { eq } = await import("drizzle-orm");
  const { getDb, schema } = await import("../../lib/db/client");
  const { buildingPatchesQuery } = await import("../../lib/feed/queries");
  const { liveParsers } = await import("../../lib/realtime/parsers");
  const { createReplayModel } = await import("../../lib/ai/replay-model");
  const { helloSpec } = await import("../../lib/ai/fixtures/hello");
  // A realistic specimen: ~30 elements, ~5 KB.
  const big = { root: "root", elements: {} as Record<string, unknown> } as typeof helloSpec;
  const kids: string[] = [];
  for (let i = 0; i < 29; i++) {
    const key = `el-${i}`;
    kids.push(key);
    (big.elements as Record<string, unknown>)[key] = {
      type: i % 3 === 0 ? "Text" : "Button",
      props: i % 3 === 0
        ? { text: `Specimen line ${i}: a short sentence describing this state of the component.`, tone: "muted" }
        : { label: `Option ${i}`, variant: i % 2 ? "outline" : "primary" },
      children: [],
    };
  }
  (big.elements as Record<string, unknown>).root = { type: "Card", props: { title: "Dropdown · 8-bit", description: "Closed, open and disabled states." }, children: kids };
  const SPEC = process.env.SMALL ? helloSpec : big;
  const { writePatchesFromStream, compileLines } = await import("../../lib/generator/patch-writer");
  const { specToJsonl } = await import("../../lib/ai/spec-stream");

  const dbName = new URL(process.env.DATABASE_URL!).pathname.slice(1);
  const sealer = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: dbName, adapter: drizzleAdapter() });

  // A browser-like client whose WebSocket counts received bytes.
  let bytes = 0;
  let frames = 0;
  const client = createRealtimeClient({
    url: process.env.NEON_REALTIME_URL!,
    parsers: liveParsers,
    webSocketFactory: (url, protocols) => {
      const ws = new WebSocket(url, protocols);
      ws.on("message", (data: Buffer) => {
        bytes += data.length;
        frames++;
      });
      return ws as unknown as globalThis.WebSocket;
    },
  });
  const waitLive = (sub: { onChange: (cb: (s: { status: string }) => void) => () => void }) =>
    new Promise<void>((resolve) => {
      const stop = sub.onChange(({ status }) => status === "live" && (stop(), resolve()));
    });

  // ---- (a) patch append -------------------------------------------------
  const qA = process.env.ORDERED
    ? buildingPatchesQuery()
    : rawSql<{ block_id: number; seq: number; line: string }>("select block_id, seq, line from block_patches");
  const subA = client.subscribe(await sealer.seal({ query: qA as ReturnType<typeof buildingPatchesQuery> }));
  let liveFirstElementAt = 0;
  let maxLinesSeen = 0;
  subA.onChange(({ data }) => {
    const rows = data ?? [];
    if (rows.length > maxLinesSeen) maxLinesSeen = rows.length;
    if (!liveFirstElementAt && rows.length >= 2) liveFirstElementAt = performance.now();
  });
  await waitLive(subA);
  bytes = 0;
  frames = 0;

  const [block] = await getDb()
    .insert(schema.blocks)
    .values({ status: "building", component: "card", style: "spike", prompt: "spike", model: "replay" })
    .returning({ id: schema.blocks.id });
  const t0 = performance.now();
  const result = streamText({ model: createReplayModel(() => SPEC), prompt: "spike" });
  const written = await writePatchesFromStream(block.id, result.textStream, { flushMs: Number(process.env.FLUSH_MS ?? 250) });
  const genMs = performance.now() - t0;
  await subA.awaitRows((rows) => rows.filter((r) => r.block_id === block.id).length >= written.lines, 10_000);
  const liveRows = [...(subA.getSnapshot().data ?? [])].sort((x, y) => x.seq - y.seq);
  const compiled = compileLines(liveRows.filter((r) => r.block_id === block.id).map((r) => r.line));
  const patchBytes = bytes;
  const patchFrames = frames;
  const same = JSON.stringify(compiled) === JSON.stringify(written.spec);
  subA.unsubscribe();
  await getDb().delete(schema.blocks).where(eq(schema.blocks.id, block.id));

  // ---- (b) full-spec rewrite -------------------------------------------
  const [blockB] = await getDb()
    .insert(schema.blocks)
    .values({ status: "building", component: "card", style: "spike-b", prompt: "spike", model: "replay", spec: {} })
    .returning({ id: schema.blocks.id });
  const subB = client.subscribe(
    await sealer.seal({
      query: rawSql<{ id: number; spec: unknown }>(
        "select id, spec from blocks where status = 'building' and style = 'spike-b'",
      ),
    }),
  );
  await waitLive(subB);
  await new Promise((r) => setTimeout(r, 300));
  bytes = 0;
  frames = 0;
  const lines = specToJsonl(SPEC).trim().split("\n");
  // Same cadence as (a): one update per flush with the spec-so-far.
  for (let i = 1; i <= lines.length; i++) {
    await getDb()
      .update(schema.blocks)
      .set({ spec: compileLines(lines.slice(0, i)) })
      .where(eq(schema.blocks.id, blockB.id));
  }
  await new Promise((r) => setTimeout(r, 1500));
  const rewriteBytes = bytes;
  const rewriteFrames = frames;
  subB.unsubscribe();
  await getDb().delete(schema.blocks).where(eq(schema.blocks.id, blockB.id));
  client.close();

  const specBytes = JSON.stringify(SPEC).length;
  console.log(JSON.stringify({
    generation_ms: Math.round(genMs),
    patch_lines: written.lines,
    max_lines_seen_live: maxLinesSeen,
    live_compiled_matches_server_spec: same,
    final_spec_bytes: specBytes,
    a_patch_append: { ws_bytes: patchBytes, frames: patchFrames },
    b_full_rewrite: { ws_bytes: rewriteBytes, frames: rewriteFrames, updates: lines.length },
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
