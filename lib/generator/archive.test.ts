import { describe, expect, it } from "vitest";

import { type ArchiveCandidate, archiveModelId, archiveTurn, chooseArchive, isArchiveModel, originalModel } from "./archive";

const cand = (id: number, component: string, style: string) => ({ id, component, style, style_label: style, prompt: "", model: "claude-opus-5-5", spec: { root: "s", elements: {} }, build_ms: 9_000 }) as unknown as ArchiveCandidate;

describe("archive", () => {
  it("names replays after the model that built them", () => {
    const m = archiveModelId("claude-opus-5-5");
    expect(isArchiveModel(m)).toBe(true);
    expect(originalModel(m)).toBe("claude-opus-5-5");
    expect(isArchiveModel("claude-opus-5-5")).toBe(false);
  });

  it("every 2nd block alternates AI and archive", () => {
    expect(archiveTurn(["claude-opus-5-5"], 2)).toBe(true);
    expect(archiveTurn(["archive:claude-opus-5-5", "claude-opus-5-5"], 2)).toBe(false);
    expect(archiveTurn([], 2)).toBe(false);
  });

  it("every 3rd block: two new builds, then a replay", () => {
    expect(archiveTurn(["claude-opus-5-5", "archive:x"], 3)).toBe(false);
    expect(archiveTurn(["claude-opus-5-5", "claude-opus-5-5", "archive:x"], 3)).toBe(true);
  });

  it("0 or 1 turns the mix off", () => {
    expect(archiveTurn(["claude-opus-5-5", "claude-opus-5-5"], 0)).toBe(false);
    expect(archiveTurn(["claude-opus-5-5", "claude-opus-5-5"], 1)).toBe(false);
  });

  it("avoids components and styles just shown", () => {
    const recent = [{ component: "slider", style: "glass" }];
    expect(chooseArchive([cand(1, "slider", "neon"), cand(2, "tabs", "glass"), cand(3, "tabs", "paper")], recent)?.id).toBe(3);
    expect(chooseArchive([cand(1, "slider", "neon"), cand(2, "tabs", "glass")], recent)?.id).toBe(2);
    expect(chooseArchive([cand(1, "slider", "neon")], recent)?.id).toBe(1);
    expect(chooseArchive([], recent)).toBeNull();
  });
});
