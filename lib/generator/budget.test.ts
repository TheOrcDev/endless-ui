import { afterEach, describe, expect, it } from "vitest";

import { budgetAllows, dailyBudgetUsd, dailyTokenBudget, DEFAULT_DAILY_TOKEN_BUDGET } from "./budget";

describe("budget", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it("a dollar budget replaces the token budget", () => {
    delete process.env.DAILY_BUDGET_USD;
    delete process.env.DAILY_TOKEN_BUDGET;
    expect(dailyTokenBudget()).toBe(DEFAULT_DAILY_TOKEN_BUDGET);
    expect(dailyBudgetUsd()).toBeNull();
    process.env.DAILY_BUDGET_USD = "40";
    process.env.DAILY_TOKEN_BUDGET = "1000";
    expect(dailyBudgetUsd()).toBe(40);
    expect(dailyTokenBudget()).toBeNull();
  });

  it("ignores junk values", () => {
    process.env.DAILY_BUDGET_USD = "lots";
    expect(dailyBudgetUsd()).toBeNull();
  });

  it("stops the AI at either limit, and always when paused", () => {
    const s = { paused: false, tokensToday: 100, costTodayUsd: 1 };
    expect(budgetAllows(s, 1_000, 5)).toBe(true);
    expect(budgetAllows(s, 100, null)).toBe(false);
    expect(budgetAllows(s, null, 1)).toBe(false);
    expect(budgetAllows({ ...s, paused: true }, null, null)).toBe(false);
  });
});
