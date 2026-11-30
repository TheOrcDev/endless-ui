import { describe, expect, it } from "vitest";

import { COMPONENTS } from "./components";
import { COMPOSITIONS } from "./compositions";
import {
  mulberry32,
  PICK_WEIGHTS,
  pickNext,
  RECENT_COMPONENT_WINDOW,
  RECENT_COMPOSITION_WINDOW,
  RECENT_FAMILY_WINDOW,
  RECENT_STYLE_WINDOW,
  RECENT_SUBJECT_WINDOW,
  type RecentBlock,
} from "./pick";
import { STYLE_BY_ID, STYLES } from "./styles";
import { SUBJECTS } from "./subjects";

const remember = (p: ReturnType<typeof pickNext>): RecentBlock => ({ component: p.component.id, style: p.styleId, composition: p.composition.id, subject: p.subject });

describe("style deck", () => {
  it("has unique styles, each with a family and palette variants", () => {
    expect(STYLES.length).toBeGreaterThanOrEqual(40);
    for (const s of STYLES) expect(s.palettes.length, s.id).toBeGreaterThanOrEqual(2);
    expect(new Set(COMPOSITIONS.map((c) => c.id)).size).toBe(COMPOSITIONS.length);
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
    expect(counts.invent / N).toBeCloseTo(PICK_WEIGHTS.invent, 1);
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
      history.unshift(remember(p));
    }
  });

  it("spreads families, compositions and subjects", () => {
    const rng = mulberry32(77);
    const history: RecentBlock[] = [];
    for (let i = 0; i < 2000; i++) {
      const p = pickNext(history, rng);
      const fams = history.slice(0, RECENT_FAMILY_WINDOW).flatMap((b) => b.style.split("+").map((id) => STYLE_BY_ID.get(id)?.family));
      if (p.mode !== "invent") for (const s of p.styles) expect(fams).not.toContain(s.family);
      expect(history.slice(0, RECENT_COMPOSITION_WINDOW).map((b) => b.composition)).not.toContain(p.composition.id);
      expect(history.slice(0, RECENT_SUBJECT_WINDOW).map((b) => b.subject)).not.toContain(p.subject);
      expect(p.palettes).toHaveLength(p.styles.length);
      p.styles.forEach((s, j) => expect(s.palettes).toContain(p.palettes[j]));
      history.unshift(remember(p));
    }
  });

  it("remixes blend two different families", () => {
    const rng = mulberry32(3);
    let remixes = 0;
    for (let i = 0; i < 500; i++) {
      const p = pickNext([], rng);
      if (p.mode !== "remix") continue;
      remixes++;
      expect(p.styles[0].family).not.toBe(p.styles[1].family);
    }
    expect(remixes).toBeGreaterThan(100);
  });

  it("uses every composition and subject over time", () => {
    const rng = mulberry32(11);
    const history: RecentBlock[] = [];
    const comps = new Set<string>();
    const subjects = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const p = pickNext(history, rng);
      comps.add(p.composition.id);
      subjects.add(p.subject);
      history.unshift(remember(p));
    }
    expect(comps.size).toBe(COMPOSITIONS.length);
    expect(subjects.size).toBe(SUBJECTS.length);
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
      history.unshift(remember(p));
    }
    expect(seenC.size).toBe(COMPONENTS.length);
    expect(seenS.size).toBeGreaterThanOrEqual(STYLES.length - 2);
  });
});
