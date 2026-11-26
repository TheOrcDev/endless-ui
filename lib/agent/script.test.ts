import { describe, expect, it } from "vitest";

import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";
import { validateSpec } from "@/lib/generator/validate";

import { addressableNames, sanitizeScript } from "./script";

const glass = FIXTURE_SPECIMENS.find((f) => f.style === "glassmorphism")!.spec;

describe("interaction scripts", () => {
  it("collects names from labels, titles and options", () => {
    const names = addressableNames(glass);
    expect(names.has("wi-fi")).toBe(true);
    expect(names.has("control center")).toBe(true);
  });

  it("keeps valid steps and drops unknown refs, unsafe actions and extras", () => {
    const { steps, dropped } = sanitizeScript(
      [
        { ref: "Wi-Fi", action: "setChecked", args: [false] },
        { ref: "Nope", action: "setChecked", args: [true] },
        { ref: "AirDrop", action: "press" },
        { ref: "Bluetooth", action: "setChecked", args: [false] },
      ],
      glass,
    );
    expect(steps.map((s) => s.ref)).toEqual(["Wi-Fi", "Bluetooth"]);
    expect(dropped).toBe(2);
  });

  it("caps scripts at 6 steps", () => {
    const many = Array.from({ length: 9 }, () => ({ ref: "Wi-Fi", action: "toggle" }));
    expect(sanitizeScript(many, glass).steps).toHaveLength(6);
  });

  it("travels through validateSpec into the sanitized spec", () => {
    const r = validateSpec({ ...glass, script: [{ ref: "AirDrop", action: "setChecked", args: [true] }] });
    // replaces the fixture's own script
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.script).toHaveLength(1);
      expect((r.spec as unknown as { script: unknown[] }).script).toHaveLength(1);
    }
  });

  it("a spec without a script is unchanged", () => {
    const plain = FIXTURE_SPECIMENS.find((f) => f.style === "8-bit")!.spec;
    const r = validateSpec(plain);
    expect(r.ok && r.script).toEqual([]);
    expect(r.ok && "script" in r.spec).toBe(false);
  });
});

describe("fixture scripts", () => {
  it("every fixture script survives validation intact", () => {
    for (const f of FIXTURE_SPECIMENS) {
      const raw = (f.spec as unknown as { script?: unknown[] }).script;
      if (!raw) continue;
      const r = validateSpec(f.spec);
      expect(r.ok, f.style).toBe(true);
      if (r.ok) expect({ style: f.style, dropped: r.scriptDropped, kept: r.script.length }).toEqual({ style: f.style, dropped: 0, kept: raw.length });
    }
  });
});
