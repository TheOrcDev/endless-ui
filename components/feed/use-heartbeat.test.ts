import { describe, expect, it } from "vitest";

import { AWAY_AFTER_MS, isWatching } from "./use-heartbeat";

describe("heartbeat", () => {
  it("only a visible, recently used tab keeps the AI building", () => {
    const now = 10_000_000;
    expect(isWatching({ visible: true, lastInputAt: now - 1_000, now })).toBe(true);
    expect(isWatching({ visible: false, lastInputAt: now - 1_000, now })).toBe(false);
    expect(isWatching({ visible: true, lastInputAt: now - AWAY_AFTER_MS - 1, now })).toBe(false);
  });
});
