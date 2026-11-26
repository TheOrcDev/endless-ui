/**
 * DB integration tests. Run with: RUN_DB_TESTS=1 pnpm test
 * Destructive: trims the real feed to KEEP_DONE_BLOCKS in the configured
 * database. Point .env.local at a dev/test Neon branch, never production.
 */
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

config({ path: ".env.local", quiet: true });

const run = process.env.RUN_DB_TESTS ? describe : describe.skip;

run("housekeeping (db)", () => {
  it("keeps tables bounded", async () => {
    const { getDb, schema } = await import("@/lib/db/client");
    const { housekeeping, KEEP_DONE_BLOCKS } = await import("./housekeeping");
    const db = getDb();
    const tag = `hk-${Date.now()}`;
    const row = { component: "hk", style: tag, prompt: "hk", model: "test" };
    await db.insert(schema.blocks).values(Array.from({ length: KEEP_DONE_BLOCKS + 30 }, () => ({ ...row, status: "done" as const })));
    await db.execute(sql`insert into blocks (status, component, style, prompt, model, created_at) values
      ('failed', 'hk', ${tag}, 'hk', 'test', now() - interval '2 hours'),
      ('failed', 'hk', ${tag}, 'hk', 'test', now()),
      ('building', 'hk', ${tag}, 'hk', 'test', now() - interval '10 minutes'),
      ('building', 'hk', ${tag}, 'hk', 'test', now())`);
    await db.execute(sql`insert into heartbeats (viewer_id, seen_at) values (${`${tag}-old`}, now() - interval '1 hour'), (${`${tag}-new`}, now())`);

    await housekeeping();

    const count = async (where: ReturnType<typeof sql>) => Number((await db.execute<{ n: number }>(sql`select count(*)::int as n from blocks where ${where}`)).rows[0].n);
    expect(await count(sql`status = 'done'`)).toBe(KEEP_DONE_BLOCKS);
    expect(await count(sql`status = 'failed' and style = ${tag}`)).toBe(1);
    expect(await count(sql`status = 'building' and style = ${tag}`)).toBe(1);
    const hb = await db.execute<{ viewer_id: string }>(sql`select viewer_id from heartbeats where viewer_id like ${`${tag}%`}`);
    expect(hb.rows.map((r) => r.viewer_id)).toEqual([`${tag}-new`]);

    await db.execute(sql`delete from blocks where style = ${tag}`);
    await db.execute(sql`delete from heartbeats where viewer_id like ${`${tag}%`}`);
  }, 30_000);
});
