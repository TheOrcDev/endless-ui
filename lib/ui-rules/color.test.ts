import { describe, expect, it } from "vitest";

import { contrastRatio, ensureContrast, mixHex } from "./color";

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#ffffff", "#777777")).toBeCloseTo(contrastRatio("#777777", "#ffffff"), 8);
  });

  it("flattens a translucent foreground onto the background", () => {
    expect(contrastRatio("#00000000", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#000000ff", "#ffffff")).toBeCloseTo(21, 5);
  });
});

describe("mixHex", () => {
  it("returns the endpoints at 0% and 100%", () => {
    expect(mixHex("#ff0000", "#0000ff", 100)).toBe("#ff0000");
    expect(mixHex("#ff0000", "#0000ff", 0)).toBe("#0000ff");
  });

  it("blends in OKLab like CSS color-mix (50% black/white ≈ #636363)", () => {
    const mid = parseInt(mixHex("#000000", "#ffffff", 50).slice(1, 3), 16);
    expect(mid).toBeGreaterThan(0x5c);
    expect(mid).toBeLessThan(0x6a);
  });
});

describe("ensureContrast", () => {
  it("leaves passing colours alone", () => {
    expect(ensureContrast("#111111", ["#ffffff"], 4.5)).toEqual({ color: "#111111", ok: true, changed: false });
  });

  it("moves a failing colour just far enough", () => {
    const r = ensureContrast("#ff8a8a", ["#ff2d55"], 4.5);
    expect(r.ok).toBe(true);
    expect(r.changed).toBe(true);
    expect(contrastRatio(r.color, "#ff2d55")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(r.color, "#ff2d55")).toBeLessThan(5.5);
  });

  it("satisfies every background at once", () => {
    const r = ensureContrast("#9a9a9a", ["#ffffff", "#f1f1f1"], 4.5);
    expect(r.ok).toBe(true);
    for (const bg of ["#ffffff", "#f1f1f1"]) expect(contrastRatio(r.color, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("reports impossible targets", () => {
    expect(ensureContrast("#777777", ["#000000", "#ffffff"], 7).ok).toBe(false);
  });
});
