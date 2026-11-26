/**
 * DB integration tests (need .env.local). Run with: RUN_DB_TESTS=1 pnpm test
 */
import { config } from "dotenv";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

config({ path: ".env.local", quiet: true });

const run = process.env.RUN_DB_TESTS ? describe : describe.skip;

const textModel = (text: string) =>
  new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "text-start" as const, id: "t" },
          { type: "text-delta" as const, id: "t", delta: text },
          { type: "text-end" as const, id: "t" },
          {
            type: "finish" as const,
            finishReason: { unified: "stop" as const, raw: undefined },
            usage: { inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 5, text: 5, reasoning: undefined } },
          },
        ],
      }),
    }),
  });

run("generateBlock (db)", () => {
  it("publishes a valid replay specimen and removes its patches", async () => {
    const { generateBlock } = await import("./generate-block");
    const { getDb, schema } = await import("@/lib/db/client");
    const r = await generateBlock({ modelId: "replay" });
    expect(r.status).toBe("done");
    const [row] = await getDb().select().from(schema.blocks).where(eq(schema.blocks.id, r.blockId));
    expect(row.status).toBe("done");
    expect(row.spec).toBeTruthy();
    const patches = await getDb().select().from(schema.blockPatches).where(eq(schema.blockPatches.block_id, r.blockId));
    expect(patches).toHaveLength(0);
    await getDb().delete(schema.blocks).where(eq(schema.blocks.id, r.blockId));
  }, 30_000);

  it("marks invalid output as failed with a reason", async () => {
    const { generateBlock } = await import("./generate-block");
    const { getDb, schema } = await import("@/lib/db/client");
    const bad = '{"op":"add","path":"/root","value":"x"}\n{"op":"add","path":"/elements/x","value":{"type":"Iframe","props":{},"children":[]}}\n';
    const r = await generateBlock({ modelId: "test-model", model: textModel(bad) });
    expect(r.status).toBe("failed");
    expect(r.error).toContain("unknown component");
    const [row] = await getDb().select().from(schema.blocks).where(eq(schema.blocks.id, r.blockId));
    expect(row.status).toBe("failed");
    expect(row.tokens_in).toBe(10);
    await getDb().delete(schema.blocks).where(eq(schema.blocks.id, r.blockId));
  }, 30_000);
});
