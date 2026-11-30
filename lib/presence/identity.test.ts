import { describe, expect, it } from "vitest";

import { contrastRatio } from "@/lib/ui-rules/color";

import { CURSOR_COLORS, identityFor, PUBLIC_ID, publicId } from "./identity";
import { COORD_MAX, fromCardCoords, parseClientMsg, toCardCoords } from "./protocol";

describe("identity", () => {
  it("derives a stable 10-char public id", () => {
    const id = publicId("abc123abc123abc123");
    expect(id).toMatch(PUBLIC_ID);
    expect(publicId("abc123abc123abc123")).toBe(id);
    expect(publicId("abc123abc123abc124")).not.toBe(id);
  });

  it("gives the same name and colour everywhere", () => {
    const a = identityFor(publicId("viewer-1"));
    expect(identityFor(a.id)).toEqual(a);
    expect(a.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(CURSOR_COLORS).toContain(a.color);
  });

  it("spreads names and colours across viewers", () => {
    const ids = Array.from({ length: 200 }, (_, i) => identityFor(publicId(`viewer-${i}`)));
    expect(new Set(ids.map((i) => i.name)).size).toBeGreaterThan(150);
    expect(new Set(ids.map((i) => i.color)).size).toBe(CURSOR_COLORS.length);
  });

  it("every cursor colour carries white label text at WCAG AA", () => {
    for (const c of CURSOR_COLORS) expect(contrastRatio("#ffffff", c)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("protocol", () => {
  it("round-trips card coordinates", () => {
    const rect = { left: 100, top: 50, width: 800, height: 400 };
    const { x, y } = toCardCoords(500, 250, rect);
    expect([x, y]).toEqual([5000, 5000]);
    expect(fromCardCoords(x, y, rect)).toEqual({ left: 400, top: 200 });
    expect(toCardCoords(-50, 9999, rect)).toEqual({ x: 0, y: COORD_MAX });
  });

  it("accepts only well-formed client messages", () => {
    expect(parseClientMsg('{"t":"c","b":3,"x":10,"y":20}')).toEqual({ t: "c", b: 3, x: 10, y: 20 });
    expect(parseClientMsg('{"t":"c","b":0}')).toEqual({ t: "c", b: 0, x: 0, y: 0 });
    expect(parseClientMsg('{"t":"c","b":3,"x":10.5,"y":20}')).toBeNull();
    expect(parseClientMsg('{"t":"v","ids":[1,2,3]}')).toEqual({ t: "v", ids: [1, 2, 3] });
    expect(parseClientMsg(JSON.stringify({ t: "v", ids: Array.from({ length: 41 }, (_, i) => i) }))).toBeNull();
    expect(parseClientMsg('{"t":"g","b":3,"e":"slider","k":"value","v":42}')).not.toBeNull();
    expect(parseClientMsg('{"t":"g","b":3,"e":"slider","k":"value","v":"hello"}')).toBeNull();
    expect(parseClientMsg('{"t":"g","b":3,"e":"cp","k":"value","v":"#aabbcc"}')).not.toBeNull();
    expect(parseClientMsg('{"t":"g","b":3,"e":"x","k":"label","v":1}')).toBeNull();
    expect(parseClientMsg('{"t":"x"}')).toBeNull();
    // Element anchors (lib/presence/anchor.ts)
    expect(parseClientMsg('{"t":"c","b":3,"x":10,"y":20,"a":"s.0.2.1~k3@5000,2500"}')).toEqual({ t: "c", b: 3, x: 10, y: 20, a: "s.0.2.1~k3@5000,2500" });
    expect(parseClientMsg('{"t":"d","b":3,"x":10,"y":20,"a":"c~0@1,2"}')).toEqual({ t: "d", b: 3, x: 10, y: 20, a: "c~0@1,2" });
    expect(parseClientMsg('{"t":"c","b":3,"x":10,"y":20,"a":"<script>"}')).toBeNull();
    expect(parseClientMsg(JSON.stringify({ t: "c", b: 3, x: 1, y: 1, a: `s${".1".repeat(41)}~a@1,1` }))).toBeNull();
    expect(parseClientMsg("x".repeat(2000))).toBeNull();
  });
});
