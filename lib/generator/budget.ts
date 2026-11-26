import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

export const DEFAULT_DAILY_TOKEN_BUDGET = 2_000_000;

export function dailyTokenBudget(): number {
  const raw = process.env.DAILY_TOKEN_BUDGET;
  const n = raw === undefined || raw === "" ? DEFAULT_DAILY_TOKEN_BUDGET : Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_DAILY_TOKEN_BUDGET;
}

export interface BudgetState {
  allowed: boolean;
  paused: boolean;
  tokensToday: number;
  budget: number;
}

/** Roll the day over if needed and report whether another block may run. */
export async function checkBudget(): Promise<BudgetState> {
  const res = await getDb().execute<{ tokens_today: number; paused: boolean }>(sql`
    update generator
       set tokens_today = case when day = current_date then tokens_today else 0 end,
           day = current_date
     where id = 1
     returning tokens_today, paused`);
  const row = res.rows[0] ?? { tokens_today: 0, paused: true };
  const budget = dailyTokenBudget();
  const tokensToday = Number(row.tokens_today);
  return { allowed: !row.paused && tokensToday < budget, paused: row.paused, tokensToday, budget };
}

/** SQL fragment that adds usage with day rollover (used inside the finish batch). */
export const addUsageSql = (tokens: number) => sql`
  update generator
     set tokens_today = (case when day = current_date then tokens_today else 0 end) + ${Math.max(0, Math.round(tokens))},
         day = current_date
   where id = 1`;

export async function setPaused(paused: boolean): Promise<void> {
  await getDb().execute(sql`update generator set paused = ${paused} where id = 1`);
}
