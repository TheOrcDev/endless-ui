import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { LOGO_CELLS, LOGO_HEIGHT, LOGO_WIDTH, logoSvg } from "@/lib/brand";

describe("brand logo", () => {
  it("keeps app/icon.svg in step with lib/brand.ts", () => {
    // Regenerate with: npx tsx -e 'import {logoSvg} from "./lib/brand"; require("fs").writeFileSync("app/icon.svg", logoSvg())'
    expect(readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8")).toBe(logoSvg());
  });

  it("matches the 1024px master's grid", () => {
    expect([LOGO_WIDTH, LOGO_HEIGHT]).toEqual([124, 208]);
    expect(LOGO_CELLS).toHaveLength(45);
    // Every column fades out the same way.
    expect(LOGO_CELLS.filter((c) => c.opacity === 0.1).map((c) => c.y / 21)).toEqual([5, 8, 6, 9, 7, 4]);
  });
});
