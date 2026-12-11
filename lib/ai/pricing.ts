import type { LanguageModelUsage } from "ai";

/** USD per million tokens, as billed by the Neon AI Gateway (neon.com/models, checked 2026-12-11). */
export interface ModelRates {
  input: number;
  output: number;
  cacheRead: number;
  /** 5-minute cache write. */
  cacheWrite: number;
}

export const MODEL_RATES: Record<string, ModelRates> = {
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  // Prompts up to 100k tokens (ours are ~5k).
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

/** Unknown models are priced like the most expensive known one, so the budget errs on the safe side. */
export const FALLBACK_RATES: ModelRates = MODEL_RATES["claude-fable-5-2"];

export const ratesFor = (model: string): ModelRates => MODEL_RATES[model] ?? FALLBACK_RATES;

export interface UsageBreakdown {
  /** Input billed at the full rate. */
  inputNoCache: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  /** Part of `output` spent thinking, when the provider reports it. */
  reasoning: number | null;
}

/** Split AI SDK usage into the four billed meters. */
export function usageBreakdown(usage: LanguageModelUsage): UsageBreakdown {
  const cacheRead = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const cacheWrite = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
  const inputNoCache = usage.inputTokenDetails?.noCacheTokens ?? Math.max(0, (usage.inputTokens ?? 0) - cacheRead - cacheWrite);
  return { inputNoCache, cacheRead, cacheWrite, output: usage.outputTokens ?? 0, reasoning: usage.outputTokenDetails?.reasoningTokens ?? null };
}

/** What one request cost in USD. */
export function costUsd(model: string, u: UsageBreakdown): number {
  const r = ratesFor(model);
  return (u.inputNoCache * r.input + u.cacheRead * r.cacheRead + u.cacheWrite * r.cacheWrite + u.output * r.output) / 1_000_000;
}
