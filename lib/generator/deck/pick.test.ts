import { describe, expect, it } from "vitest";

import { COMPONENTS } from "./components";
import { mulberry32, PICK_WEIGHTS, pickNext, RECENT_COMPONENT_WINDOW, RECENT_STYLE_WINDOW, type RecentBlock } from "./pick";
import { STYLES } from "./styles";

describe("style deck", () => {
  it("has 40 unique styles and unique components", () => {
    expect(STYLES.length).toBe(40);
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length);
    expect(new Set(COMPONENTS.map((c) => c.id)).size).toBe(COMPONENTS.length);
  });
});

describe("pickNext", () => {
  it("is deterministic for a seeded rng", () => {
    const a = pickNext([], mulberry32(42));
    const b = pickNext([], mulberry32(42));
    expect(a).toEqual(b);
  });

  it("mode distribution roughly matches the weights", () => {
    const rng = mulberry32(7);
    const counts = { fresh: 0, remix: 0, invent: 0 };
    const N = 20_000;
    for (let i = 0; i < N; i++) counts[pickNext([], rng).mode]++;
    expect(counts.fresh / N).toBeCloseTo(PICK_WEIGHTS.fresh, 1);
    expect(counts.remix / N).toBeCloseTo(PICK_WEIGHTS.remix, 1);
    expect(counts.invent / N).toBeGreaterThan(0.02);
    expect(counts.invent / N).toBeLessThan(0.08);
  });

  it("never repeats a recent component or style while simulating a long run", () => {
    const rng = mulberry32(1234);
    const history: RecentBlock[] = [];
    for (let i = 0; i < 2000; i++) {
      const p = pickNext(history, rng);
      const recentComponents = history.slice(0, RECENT_COMPONENT_WINDOW).map((b) => b.component);
      const recentStyles = history.slice(0, RECENT_STYLE_WINDOW).flatMap((b) => b.style.split("+"));
      expect(recentComponents).not.toContain(p.component.id);
      if (p.mode !== "invent") for (const s of p.styles) expect(recentStyles).not.toContain(s.id);
      history.unshift({ component: p.component.id, style: p.styleId });
    }
  });

  it("remixes combine two different styles", () => {
    const rng = mulberry32(99);
    for (let i = 0; i < 500; i++) {
      const p = pickNext([], rng);
      if (p.mode === "remix") {
        expect(p.styles).toHaveLength(2);
        expect(p.styles[0].id).not.toBe(p.styles[1].id);
        expect(p.styleId).toBe(`${p.styles[0].id}+${p.styles[1].id}`);
      }
    }
  });

  it("covers every component and most styles over time", () => {
    const rng = mulberry32(5);
    const history: RecentBlock[] = [];
    const seenC = new Set<string>();
    const seenS = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const p = pickNext(history, rng);
      seenC.add(p.component.id);
      p.styles.forEach((s) => seenS.add(s.id));
      history.unshift({ component: p.component.id, style: p.styleId });
    }
    expect(seenC.size).toBe(COMPONENTS.length);
    expect(seenS.size).toBeGreaterThanOrEqual(STYLES.length - 2);
  });
});
