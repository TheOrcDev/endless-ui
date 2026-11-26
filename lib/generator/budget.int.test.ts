/** DB integration tests. Run with: RUN_DB_TESTS=1 pnpm test */
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it } from "vitest";

config({ path: ".env.local", quiet: true });

const run = process.env.RUN_DB_TESTS ? describe : describe.skip;

run("budget (db)", () => {
  const original = process.env.DAILY_TOKEN_BUDGET;
  const reset = async () => {
    const { getDb } = await import("@/lib/db/client");
    await getDb().execute(sql`update generator set paused = false, tokens_today = 0, day = current_date where id = 1`);
  };
  afterEach(() => {
    process.env.DAILY_TOKEN_BUDGET = original;
  });
  afterAll(reset);

  it("blocks generation when the budget is 0", async () => {
    const { checkBudget } = await import("./budget");
    await reset();
    process.env.DAILY_TOKEN_BUDGET = "0";
    expect((await checkBudget()).allowed).toBe(false);
    process.env.DAILY_TOKEN_BUDGET = "1000";
    expect((await checkBudget()).allowed).toBe(true);
  });

  it("rolls tokens over on a new day", async () => {
    const { getDb } = await import("@/lib/db/client");
    const { checkBudget, addUsageSql } = await import("./budget");
    await getDb().execute(sql`update generator set tokens_today = 999, day = current_date - 1 where id = 1`);
    expect((await checkBudget()).tokensToday).toBe(0);
    await getDb().execute(addUsageSql(250));
    await getDb().execute(addUsageSql(250));
    expect((await checkBudget()).tokensToday).toBe(500);
  });

  it("the paused flag is a kill switch", async () => {
    const { checkBudget, setPaused } = await import("./budget");
    await reset();
    await setPaused(true);
    const s = await checkBudget();
    expect(s.paused).toBe(true);
    expect(s.allowed).toBe(false);
    await setPaused(false);
  });
});
