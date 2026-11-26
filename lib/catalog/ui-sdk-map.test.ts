import { describe, expect, it } from "vitest";

import { defs } from "./defs";
import { FIXTURE_SPECIMENS } from "./fixtures/specimens";
import { copyPromptFor, UI_SDK_COMPONENTS, uiSdkComponentsIn } from "./ui-sdk-map";

describe("ui-sdk map", () => {
  it("only maps real catalog types", () => {
    for (const t of Object.keys(UI_SDK_COMPONENTS)) expect(Object.keys(defs)).toContain(t);
  });
  it("finds UI SDK components in every fixture", () => {
    for (const f of FIXTURE_SPECIMENS) expect(uiSdkComponentsIn(f.spec).length, f.style).toBeGreaterThan(0);
  });
  it("names them in the copy prompt", () => {
    const f = FIXTURE_SPECIMENS.find((x) => x.style === "shadcn-minimal")!;
    expect(copyPromptFor(f.prompt, f.spec)).toMatch(/Build it with ui-sdk \(@ui-sdk\/react\): Select, .*Listbox.*Menu/);
  });
});
