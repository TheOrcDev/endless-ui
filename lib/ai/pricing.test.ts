import { describe, expect, it } from "vitest";

import { costUsd, FALLBACK_RATES, ratesFor, usageBreakdown } from "./pricing";

const usage = (o: { input?: number; noCache?: number; read?: number; write?: number; output?: number; reasoning?: number }) =>
  ({
    inputTokens: o.input,
    inputTokenDetails: { noCacheTokens: o.noCache, cacheReadTokens: o.read, cacheWriteTokens: o.write },
    outputTokens: o.output,
    outputTokenDetails: { textTokens: undefined, reasoningTokens: o.reasoning },
    totalTokens: undefined,
  }) as Parameters<typeof usageBreakdown>[0];

describe("pricing", () => {
  it("prices the four meters separately", () => {
    // Opus 5.5: 250 uncached × $4 + 4,950 cache reads × $0.20 + 1,500 out × $20 (per MTok)
    const u = usageBreakdown(usage({ input: 5_200, noCache: 250, read: 4_950, write: 0, output: 1_500 }));
    expect(costUsd("claude-opus-5-5", u)).toBeCloseTo(0.03199, 5);
  });

  it("derives uncached input when the provider only reports totals", () => {
    expect(usageBreakdown(usage({ input: 5_200, read: 4_950, output: 10 })).inputNoCache).toBe(250);
    expect(usageBreakdown(usage({ input: 100, output: 10 })).inputNoCache).toBe(100);
  });

  it("caching makes the same block much cheaper", () => {
    const cold = costUsd("claude-opus-5-5", usageBreakdown(usage({ input: 5_200, noCache: 5_200, output: 1_500 })));
    const warm = costUsd("claude-opus-5-5", usageBreakdown(usage({ input: 5_200, noCache: 250, read: 4_950, output: 1_500 })));
    expect(warm / cold).toBeLessThan(0.65);
  });

  it("prices unknown models like the most expensive known one", () => {
    expect(ratesFor("some-new-model")).toBe(FALLBACK_RATES);
    expect(ratesFor("claude-haiku-5-5").output).toBe(0.5);
  });
});
