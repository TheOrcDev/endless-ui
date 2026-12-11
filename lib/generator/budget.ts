import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

export const DEFAULT_DAILY_TOKEN_BUDGET = 2_000_000;

const envNumber = (raw: string | undefined): number | null => {
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** Daily model spend cap in USD (`DAILY_BUDGET_USD`), or null when unset. */
export function dailyBudgetUsd(): number | null {
  return envNumber(process.env.DAILY_BUDGET_USD);
}

/**
 * Daily token cap, or null when a dollar budget replaces it. Tokens count
 * cache reads at full weight, so once `DAILY_BUDGET_USD` is set it wins.
 */
export function dailyTokenBudget(): number | null {
  if (dailyBudgetUsd() !== null) return null;
  return envNumber(process.env.DAILY_TOKEN_BUDGET) ?? DEFAULT_DAILY_TOKEN_BUDGET;
}

/**
 * `generator.cost_today_usd` arrived after launch (drizzle/0002). Add it here
 * too, so a deploy without the migration keeps working. Checked once per
 * instance; the ALTER only runs when the column is missing.
 */
let costColumn: Promise<boolean> | undefined;
export function ensureCostColumn(): Promise<boolean> {
  return (costColumn ??= (async () => {
    const db = getDb();
    try {
      const has = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from information_schema.columns where table_name = 'generator' and column_name = 'cost_today_usd'`,
      );
      if (Number(has.rows[0]?.n ?? 0) === 0) {
        await db.execute(sql`alter table generator add column if not exists cost_today_usd double precision not null default 0`);
      }
      return true;
    } catch (err) {
      console.error(`[budget] cost_today_usd unavailable, dollar budget disabled: ${String(err)}`);
      costColumn = undefined; // retry on a later call
      return false;
    }
  })());
}

export interface BudgetState {
  /** The AI may build another block (the archive is free and always allowed unless paused). */
  allowed: boolean;
  paused: boolean;
  tokensToday: number;
  costTodayUsd: number;
  /** Null when the dollar budget replaces it. */
  budget: number | null;
  budgetUsd: number | null;
}

/** Whether the AI (not the free archive) may run, from today's usage. Pure, for tests. */
export function budgetAllows(s: { paused: boolean; tokensToday: number; costTodayUsd: number }, budget: number | null, budgetUsd: number | null): boolean {
  if (s.paused) return false;
  if (budgetUsd !== null && s.costTodayUsd >= budgetUsd) return false;
  if (budget !== null && s.tokensToday >= budget) return false;
  return true;
}

/** Roll the day over if needed and report whether another AI block may run. */
export async function checkBudget(): Promise<BudgetState> {
  const withCost = await ensureCostColumn();
  const res = withCost
    ? await getDb().execute<{ tokens_today: number; cost_today_usd: number; paused: boolean }>(sql`
        update generator
           set tokens_today = case when day = current_date then tokens_today else 0 end,
               cost_today_usd = case when day = current_date then cost_today_usd else 0 end,
               day = current_date
         where id = 1
         returning tokens_today, cost_today_usd, paused`)
    : await getDb().execute<{ tokens_today: number; cost_today_usd: number; paused: boolean }>(sql`
        update generator
           set tokens_today = case when day = current_date then tokens_today else 0 end,
               day = current_date
         where id = 1
         returning tokens_today, 0::float8 as cost_today_usd, paused`);
  const row = res.rows[0] ?? { tokens_today: 0, cost_today_usd: 0, paused: true };
  // Without the column there is nothing to measure dollars against: the token budget applies.
  const budgetUsd = withCost ? dailyBudgetUsd() : null;
  const budget = budgetUsd === null ? (envNumber(process.env.DAILY_TOKEN_BUDGET) ?? DEFAULT_DAILY_TOKEN_BUDGET) : null;
  const state = { paused: row.paused, tokensToday: Number(row.tokens_today), costTodayUsd: Number(row.cost_today_usd) };
  return { ...state, allowed: budgetAllows(state, budget, budgetUsd), budget, budgetUsd };
}

/**
 * SQL that adds usage with day rollover (used inside the finish batch).
 * `withCost` = `await ensureCostColumn()`: when the column exists it is
 * always rolled over with the tokens, so a free block can't carry
 * yesterday's spend into today.
 */
export const addUsageSql = (tokens: number, usd = 0, withCost = false) => {
  const t = Math.max(0, Math.round(tokens));
  if (!withCost) {
    return sql`
      update generator
         set tokens_today = (case when day = current_date then tokens_today else 0 end) + ${t},
             day = current_date
       where id = 1`;
  }
  const d = Number.isFinite(usd) && usd > 0 ? usd : 0;
  return sql`
    update generator
       set tokens_today = (case when day = current_date then tokens_today else 0 end) + ${t},
           cost_today_usd = (case when day = current_date then cost_today_usd else 0 end) + ${d},
           day = current_date
     where id = 1`;
};

export async function setPaused(paused: boolean): Promise<void> {
  await getDb().execute(sql`update generator set paused = ${paused} where id = 1`);
}
