import type { Spec } from "@json-render/core";
import { describe, expect, it } from "vitest";

import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";

import { validateSpec } from "./validate";

const base = (): Spec => ({
  root: "specimen",
  elements: {
    specimen: { type: "Specimen", props: { tokens: { background: "#000000", foreground: "#ffffff", primary: "#ff0000" }, font: "sans" }, children: ["btn"] },
    btn: { type: "Button", props: { label: "Go" }, children: [] },
  },
});

const mutate = (fn: (s: Spec & Record<string, unknown>) => void) => {
  const s = structuredClone(base()) as Spec & Record<string, unknown>;
  fn(s);
  return validateSpec(s);
};

const errorsOf = (r: ReturnType<typeof validateSpec>) => (r.ok ? [] : r.errors).join("\n");

describe("validateSpec", () => {
  it("accepts every hand-written fixture", () => {
    for (const f of FIXTURE_SPECIMENS) {
      const r = validateSpec(f.spec);
      expect(errorsOf(r), f.style).toBe("");
      expect(r.ok).toBe(true);
    }
  });

  it("accepts a minimal valid spec", () => {
    expect(validateSpec(base()).ok).toBe(true);
  });

  it("extracts an invented style label from /meta", () => {
    const r = mutate((s) => (s.meta = { styleLabel: "Moss Terminal" }));
    expect(r.ok && r.styleLabel).toBe("Moss Terminal");
  });

  it.each([
    ["non-Specimen root", (s: Spec) => (s.root = "btn"), "root must be a Specimen"],
    ["missing root element", (s: Spec) => (s.root = "nope"), "is not defined"],
    ["unknown component", (s: Spec) => (s.elements.btn.type = "Iframe"), "unknown component"],
    ["unknown prop", (s: Spec) => ((s.elements.btn.props as Record<string, unknown>).onClick = "x"), "unknown props onClick"],
    ["bad prop type", (s: Spec) => ((s.elements.btn.props as Record<string, unknown>).size = "huge"), "Button).size"],
    ["state expression", (s: Spec) => ((s.elements.btn.props as Record<string, unknown>).label = { $state: "/x" }), "Button).label"],
    ["event binding", (s: Spec) => ((s.elements.btn as unknown as Record<string, unknown>).on = { press: { action: "x" } }), "unsupported fields on"],
    ["visibility", (s: Spec) => ((s.elements.btn as unknown as Record<string, unknown>).visible = true), "unsupported fields visible"],
    ["dangling child", (s: Spec) => s.elements.specimen.children!.push("ghost"), 'child "ghost" is not defined'],
    ["cycle", (s: Spec) => (s.elements.btn.children = ["specimen"]), "cycle"],
    ["nested Specimen", (s: Spec) => {
      s.elements.inner = { ...s.elements.specimen, children: [] };
      s.elements.specimen.children!.push("inner");
    }, "Specimen must only be the root"],
    ["URL in text", (s: Spec) => ((s.elements.btn.props as Record<string, unknown>).label = "visit evil.com"), "URLs are not allowed"],
    ["non-hex colour", (s: Spec) => (((s.elements.specimen.props as { tokens: Record<string, string> }).tokens).primary = "red"), "tokens.primary"],
    ["extra top-level key", (s: Spec & Record<string, unknown>) => (s.state = {}), "unexpected top-level keys: state"],
  ])("rejects %s", (_name, fn, expected) => {
    expect(errorsOf(mutate(fn as (s: Spec & Record<string, unknown>) => void))).toContain(expected);
  });

  it("rejects too many elements and too deep trees", () => {
    const wide = mutate((s) => {
      for (let i = 0; i < 45; i++) {
        s.elements[`b${i}`] = { type: "Button", props: { label: "x" }, children: [] };
        s.elements.specimen.children!.push(`b${i}`);
      }
    });
    expect(errorsOf(wide)).toContain("too many elements");
    const deep = mutate((s) => {
      let parent = "specimen";
      for (let i = 0; i < 7; i++) {
        s.elements[`st${i}`] = { type: "Stack", props: {}, children: [] };
        s.elements[parent].children!.push(`st${i}`);
        parent = `st${i}`;
      }
    });
    expect(errorsOf(deep)).toContain("too deep");
  });

  it("drops unreachable elements from the sanitized spec", () => {
    const r = mutate((s) => (s.elements.orphan = { type: "Text", props: { text: "lost" }, children: [] }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.spec.elements.orphan).toBeUndefined();
  });
});
