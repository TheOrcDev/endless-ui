import { describe, expect, it } from "vitest";

import { defs } from "@/lib/catalog/defs";

import { mulberry32, pickNext } from "./deck/pick";
import { buildCopyPrompt, buildUserPrompt, componentReference, SYSTEM_PROMPT } from "./prompt";

describe("system prompt", () => {
  it("is stable (cacheable) and much smaller than the default catalog prompt", async () => {
    const again = (await import("./prompt")).SYSTEM_PROMPT;
    expect(again).toBe(SYSTEM_PROMPT);
    expect(SYSTEM_PROMPT.length).toBeLessThan(15_666);
  });

  it("documents every component", () => {
    for (const name of Object.keys(defs)) expect(componentReference()).toContain(`- ${name} {`);
  });

  it("prints compact named types", () => {
    const ref = componentReference();
    expect(ref).toContain("icon?: Icon");
    expect(ref).toContain("skin?: Skin");
    expect(ref).toContain("tokens: Tokens");
    expect(ref).toContain("background: Hex");
    expect(ref).toMatch(/options: string≤30\[\] \(2–8\)/);
  });

  it("matches snapshot", () => {
    expect(SYSTEM_PROMPT).toMatchSnapshot();
  });
});

describe("user prompt", () => {
  it("describes component and style for every mode", () => {
    const rng = mulberry32(3);
    const seen = new Set<string>();
    for (let i = 0; i < 400 && seen.size < 3; i++) {
      const p = pickNext([], rng);
      if (seen.has(p.mode)) continue;
      seen.add(p.mode);
      const u = buildUserPrompt(p);
      expect(u).toContain(p.component.name);
      for (const s of p.styles) expect(u).toContain(s.name);
      if (p.mode === "invent") expect(u).toContain('"path":"/meta"');
      if (p.mode === "remix") expect(u).toContain("remix");
      expect(buildCopyPrompt(p).length).toBeLessThan(600);
    }
    expect(seen).toEqual(new Set(["fresh", "remix", "invent"]));
  });
});
