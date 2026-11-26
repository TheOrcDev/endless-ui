/** DB integration tests. Run with: RUN_DB_TESTS=1 pnpm test */
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

config({ path: ".env.local", quiet: true });

const run = process.env.RUN_DB_TESTS ? describe : describe.skip;

run("generator lease (db)", () => {
  let reset: () => Promise<unknown>;
  beforeAll(async () => {
    const { getDb } = await import("@/lib/db/client");
    reset = () => getDb().execute(sql`update generator set lease_until = 'epoch', lease_owner = null, paused = false where id = 1`);
    await reset();
  });
  afterAll(async () => reset());

  it("exactly one of 10 parallel claims wins", async () => {
    const { claimLease } = await import("./lease");
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => claimLease(`owner-${i}`)));
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("only the owner can renew; release frees it", async () => {
    const { claimLease, releaseLease, renewLease } = await import("./lease");
    await reset();
    const lease = await claimLease("a");
    expect(lease).not.toBeNull();
    expect(await claimLease("b")).toBeNull();
    expect(await renewLease(lease!)).toBe(true);
    expect(await renewLease({ owner: "b" })).toBe(false);
    await releaseLease(lease!);
    expect(await claimLease("b")).not.toBeNull();
  });

  it("cannot be claimed while paused", async () => {
    const { getDb } = await import("@/lib/db/client");
    const { claimLease } = await import("./lease");
    await reset();
    await getDb().execute(sql`update generator set paused = true where id = 1`);
    expect(await claimLease("c")).toBeNull();
  });
});
