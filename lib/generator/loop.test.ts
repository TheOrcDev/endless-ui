import { describe, expect, it } from "vitest";

import { AI_FAILURES_BEFORE_REST, AI_REST_MS, aiResting, chooseSource, noteAiResult } from "./loop";

describe("source choice", () => {
  it("the archive covers the budget, a resting AI and its own turn", () => {
    expect(chooseSource({ aiAllowed: true, resting: false, archiveTurn: false })).toBe("ai");
    expect(chooseSource({ aiAllowed: false, resting: false, archiveTurn: false })).toBe("archive");
    expect(chooseSource({ aiAllowed: true, resting: true, archiveTurn: false })).toBe("archive");
    expect(chooseSource({ aiAllowed: true, resting: false, archiveTurn: true })).toBe("archive");
  });

  it("rests the AI after repeated failures, and a success resets the count", () => {
    const t = 1_000_000;
    for (let i = 1; i < AI_FAILURES_BEFORE_REST; i++) expect(noteAiResult("failed", t)).toBe(false);
    expect(noteAiResult("done", t)).toBe(false);
    for (let i = 1; i < AI_FAILURES_BEFORE_REST; i++) expect(noteAiResult("failed", t)).toBe(false);
    expect(noteAiResult("failed", t)).toBe(true);
    expect(aiResting(t + 1)).toBe(true);
    expect(aiResting(t + AI_REST_MS + 1)).toBe(false);
  });
});
