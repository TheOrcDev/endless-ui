import type { Spec } from "@json-render/core";
import { describe, expect, it } from "vitest";

import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";
import { resolveColors } from "@/lib/catalog/tokens-css";
import { validateSpec } from "@/lib/generator/validate";

import { contrastRatio, mixHex } from "./color";
import { applyUiRules, MIN_TEXT_CONTRAST } from "./rules";

type Tokens = Record<string, string>;
const spec = (tokens: Tokens, elements: Record<string, { type: string; props: Record<string, unknown> }>): Spec => ({
  root: "specimen",
  elements: {
    specimen: { type: "Specimen", props: { tokens, font: "sans" }, children: Object.keys(elements) },
    ...Object.fromEntries(Object.entries(elements).map(([k, v]) => [k, { ...v, children: [] }])),
  },
});
const OK_TOKENS = { background: "#ffffff", foreground: "#111111", primary: "#1d4ed8", primaryForeground: "#ffffff" };
const props = (s: Spec, key: string) => (s.elements[key] as { props: Record<string, unknown> }).props;
const status = (r: ReturnType<typeof applyUiRules>, id: string) => r.report.results.find((x) => x.id === id)?.status;

describe("applyUiRules", () => {
  it("passes a clean specimen untouched", () => {
    const input = spec(OK_TOKENS, { go: { type: "Button", props: { label: "Go" } } });
    const r = applyUiRules(input);
    expect(r.report.fixed).toEqual([]);
    expect(r.report.advisories).toEqual([]);
    expect(r.spec).toEqual(input);
  });

  it("fixes low-contrast tokens, including derived ones", () => {
    // Pastel button: white text on pale pink (≈1.6:1); muted text derived from a weak foreground.
    const input = spec({ background: "#fff5f8", foreground: "#8a6f78", primary: "#ffb3c7", primaryForeground: "#ffffff" }, { go: { type: "Button", props: { label: "Go" } } });
    const r = applyUiRules(input);
    expect(status(r, "color-contrast-passes")).toBe("fixed");
    const c = resolveColors(props(r.spec, "specimen").tokens as never, mixHex);
    expect(contrastRatio(c.primaryForeground, c.primary)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    for (const bg of [c.background, c.surface, c.muted]) expect(contrastRatio(c.foreground, bg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    for (const bg of [c.background, c.surface]) expect(contrastRatio(c.mutedForeground, bg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(props(r.spec, "specimen").tokens).not.toEqual(props(input, "specimen").tokens);
    expect((props(input, "specimen").tokens as Tokens).primaryForeground).toBe("#ffffff"); // input not mutated
  });

  it("names icon-only buttons", () => {
    const r = applyUiRules(spec(OK_TOKENS, { del: { type: "Button", props: { icon: "trash" } } }));
    expect(status(r, "icon-buttons-have-labels")).toBe("fixed");
    expect(props(r.spec, "del")).toMatchObject({ label: "Delete", iconOnly: true });
  });

  it("adds a cancel action to destructive dialogs", () => {
    const r = applyUiRules(spec(OK_TOKENS, { m: { type: "ModalPreview", props: { title: "Wipe save?", confirmLabel: "Wipe", destructive: true } } }));
    expect(props(r.spec, "m").cancelLabel).toBe("Cancel");
  });

  it("reports what it can't fix as advisories", () => {
    const r = applyUiRules(
      spec(OK_TOKENS, {
        t: { type: "Toggle", props: {} },
        h1: { type: "Heading", props: { text: "A", level: 1 } },
        h3: { type: "Heading", props: { text: "B", level: 3 } },
      }),
    );
    expect(r.report.advisories).toEqual(expect.arrayContaining(["custom-controls-have-labels", "heading-structure-sane"]));
    expect(r.report.fixed).toEqual([]);
  });

  it("is idempotent and its output still validates — for every fixture", () => {
    for (const f of FIXTURE_SPECIMENS) {
      const once = applyUiRules(f.spec);
      const twice = applyUiRules(once.spec);
      expect(twice.report.fixed, f.style).toEqual([]);
      expect(twice.spec, f.style).toEqual(once.spec);
      const v = validateSpec(once.spec);
      expect(v.ok ? "" : v.errors.join("; "), f.style).toBe("");
    }
  });
});
