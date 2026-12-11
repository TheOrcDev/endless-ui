import { describe, expect, it } from "vitest";

import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";
import { systemPrompt, SYSTEM_PROMPT } from "@/lib/generator/prompt";

import { createCompactTranslator, specToCompact } from "./compact-format";
import { compileLines, specToJsonl } from "./spec-stream";

describe("compact output format", () => {
  it("round-trips every fixture to the same spec as JSONL", () => {
    for (const f of FIXTURE_SPECIMENS) {
      const translate = createCompactTranslator();
      const viaCompact = compileLines(specToCompact(f.spec).split("\n").flatMap(translate));
      const viaJsonl = compileLines(specToJsonl(f.spec).trim().split("\n"));
      expect(viaCompact.root).toBe(viaJsonl.root);
      expect(Object.keys(viaCompact.elements)).toEqual(Object.keys(viaJsonl.elements));
      for (const [k, el] of Object.entries(viaJsonl.elements)) {
        expect(viaCompact.elements[k].type).toBe(el.type);
        expect(viaCompact.elements[k].props).toEqual(el.props ?? {});
        expect(viaCompact.elements[k].children ?? []).toEqual(el.children ?? []);
      }
      expect((viaCompact as { script?: unknown }).script).toEqual((viaJsonl as { script?: unknown }).script);
    }
  });

  it("is shorter than JSONL", () => {
    const f = FIXTURE_SPECIMENS[0];
    expect(specToCompact(f.spec).length).toBeLessThan(specToJsonl(f.spec).length * 0.8);
  });

  it("skips prose and broken lines, handles meta", () => {
    const t = createCompactTranslator();
    expect(t("Here is your specimen:")).toEqual([]);
    expect(t('["a","Text",')).toEqual([]);
    expect(t('["bad key!","Text",{}]')).toEqual([]);
    expect(t('["$meta",{"styleLabel":"Moss"}]')).toEqual(['{"op":"add","path":"/meta","value":{"styleLabel":"Moss"}}']);
    expect(t('["s","Specimen",{},["x"]]')).toHaveLength(2); // root + element
    expect(t('["x","Text",{"text":"hi"}]')).toHaveLength(1);
  });

  it("leaves the default system prompt untouched and swaps only the format parts", () => {
    expect(systemPrompt("jsonl")).toBe(SYSTEM_PROMPT);
    const compact = systemPrompt("compact");
    expect(compact).not.toContain('"op":"add"');
    expect(compact).toContain('["$script"');
    expect(compact.length).toBeLessThan(SYSTEM_PROMPT.length);
  });
});
