import { describe, expect, it } from "vitest";

import { createRateLimiter } from "./rate-limit";

describe("rate limiter", () => {
  it("allows a burst up to capacity, then refills over time", () => {
    const take = createRateLimiter({ capacity: 3, refillPerSec: 1 });
    expect([take("a", 0), take("a", 0), take("a", 0), take("a", 0)]).toEqual([true, true, true, false]);
    expect(take("b", 0)).toBe(true); // separate key
    expect(take("a", 1_000)).toBe(true); // one token back after 1 s
    expect(take("a", 1_000)).toBe(false);
  });

  it("bounds memory", () => {
    const take = createRateLimiter({ capacity: 1, refillPerSec: 1, maxKeys: 2 });
    take("a", 0);
    take("b", 0);
    take("c", 0); // evicts "a"
    expect(take("a", 0)).toBe(true); // fresh bucket again
  });
});
