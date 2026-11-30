import type { AgentComponent, AgentStep } from "@ui-sdk/react/agent";
import { describe, expect, it } from "vitest";

import { MAX_TESTS, planTests, summarize, type TestIO } from "./ui-tests";

/** A tiny stand-in for the UI SDK bridge: applies actions to component state, clamps ranges, refuses disabled controls. */
function fakeBridge(components: AgentComponent[], opts: { clamp?: boolean; brokenToggle?: boolean } = {}) {
  const start = structuredClone(components);
  let state = structuredClone(components);
  const get = (ref: string) => state.find((c) => c.ref === ref);
  const io: TestIO = {
    async act(steps: AgentStep[]) {
      for (const [i, s] of steps.entries()) {
        const c = get(s.ref);
        if (!c || !c.actions.includes(s.action)) return { ok: false, error: { step: i, message: `can't ${s.action}` } };
        const [a] = s.args ?? [];
        if (s.action === "setChecked") c.checked = opts.brokenToggle ? c.checked : a;
        if (s.action === "setPressed") c.pressed = a;
        if (s.action === "setOpen") c.open = a;
        if (s.action === "open") c.value = [...((c.value as unknown[]) ?? []), a];
        if (s.action === "next") c.month = "1976-08";
        if (s.action === "previous") c.month = "1976-07";
        if (s.action === "clear") c.value = "";
        if (s.action === "decrement") c.value = (c.value as number) - ((c.step as number) ?? 1);
        if (s.action === "setValue") {
          const max = c.max as number | undefined;
          c.value = c.component === "otp-input" ? "[redacted]" : typeof a === "number" && max !== undefined && opts.clamp !== false ? Math.min(a, max) : a;
        }
      }
      return { ok: true };
    },
    read: (ref) => get(ref),
    async items() {
      return [];
    },
    async restore() {
      // Like UI SDK's history: redacted (secret) fields can't be put back.
      const missed: unknown[] = [];
      state = state.map((c) => {
        const orig = start.find((o) => o.ref === c.ref)!;
        if (c.value === "[redacted]") {
          missed.push({ ref: c.ref, key: "value" });
          return c;
        }
        return structuredClone(orig);
      });
      return missed;
    },
  };
  return { io, get };
}

const run = async (components: AgentComponent[], opts?: Parameters<typeof fakeBridge>[1]) => {
  const { io } = fakeBridge(components, opts);
  const tests = planTests(components);
  const out = [];
  for (const t of tests) out.push({ id: t.id, title: t.title, ...(await t.run(io)) });
  return out;
};

const sw: AgentComponent = { ref: "c1", component: "switch", label: "Wi-Fi", checked: true, actions: ["setChecked"] };
const slider: AgentComponent = { ref: "c2", component: "slider", label: "Volume", value: 62, min: 0, max: 100, step: 1, actions: ["setValue"] };
const num: AgentComponent = { ref: "c3", component: "number-input", label: "Point size", value: 48, min: 6, max: 144, step: 2, actions: ["setValue", "increment", "decrement"] };
const tabs: AgentComponent = { ref: "c4", component: "tabs", label: "Tabs", value: "CPU", items: [{ value: "CPU", label: "CPU" }, { value: "MEM", label: "MEM" }], actions: ["setValue"] };
const locked: AgentComponent = { ref: "c5", component: "switch", label: "Low power", checked: true, disabled: true, actions: [] };
const otp: AgentComponent = { ref: "c6", component: "otp-input", label: "Verification code", value: "", actions: ["setValue", "clear"] };
const menu: AgentComponent = { ref: "c7", component: "menu", label: "My Account", open: false, actions: ["setOpen", "press"] };
const dialog: AgentComponent = { ref: "c8", component: "alert-dialog", label: "Open dialog", open: false, actions: ["setOpen", "press"] };
const cal: AgentComponent = { ref: "c9", component: "calendar", label: "Calendar", value: "1976-07-09", month: "1976-07", actions: ["setValue", "next", "previous"] };
const button: AgentComponent = { ref: "c10", component: "button", label: "Start game", actions: ["press"] };

describe("planTests", () => {
  it("starts with a naming check and ends by restoring the block", () => {
    const tests = planTests([sw]);
    expect(tests[0].id).toBe("names");
    expect(tests.at(-1)!.id).toBe("restore");
  });

  it("never presses buttons or opens modal dialogs", () => {
    const ids = planTests([button, dialog]).map((t) => t.id);
    expect(ids).toEqual(["names", "restore"]);
  });

  it("caps the number of tests", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...sw, ref: `s${i}`, label: `Switch ${i}` }));
    expect(planTests(many)).toHaveLength(MAX_TESTS);
  });

  it("skips off-page components and the 'more' marker", () => {
    const ids = planTests([{ ...sw, offPage: true }, { ref: "more", component: "more", actions: [] }]).map((t) => t.id);
    expect(ids).toEqual(["names", "restore"]);
  });
});

describe("running the plan", () => {
  it("passes every test on well-behaved controls", async () => {
    const results = await run([sw, slider, num, tabs, locked, otp, menu, cal]);
    const bad = results.filter((r) => r.status !== "pass");
    // "Tabs" is a generic name, so the naming check warns; everything else passes.
    expect(bad.map((r) => r.id)).toEqual(["names"]);
    expect(results.find((r) => r.id === "c3-range")!.detail).toMatch(/stepped down to 142/);
    expect(results.find((r) => r.id === "c6-type")!.detail).toMatch(/redacted/);
    expect(results.find((r) => r.id === "c9-month")!.detail).toMatch(/1976-07 → 1976-08 → back/);
  });

  it("cleans up secret fields itself, since history can't restore them", async () => {
    const results = await run([otp]);
    expect(results.find((r) => r.id === "restore")).toMatchObject({ status: "pass" });
  });

  it("fails the restore check when a control is left changed", async () => {
    const { io, get } = fakeBridge([sw]);
    const restore = planTests([sw]).at(-1)!;
    get("c1")!.checked = false;
    io.restore = async () => [];
    expect((await restore.run(io)).status).toBe("fail");
  });

  it("catches a control that ignores the agent", async () => {
    const results = await run([sw], { brokenToggle: true });
    expect(results.find((r) => r.id === "c1-checked")!.status).toBe("fail");
  });

  it("catches a range that doesn't clamp", async () => {
    const results = await run([slider], { clamp: false });
    expect(results.find((r) => r.id === "c2-range")).toMatchObject({ status: "fail" });
  });

  it("summarizes outcomes", () => {
    expect(summarize([{ status: "pass", detail: "" }, { status: "warn", detail: "" }, { status: "fail", detail: "" }, { status: "pass", detail: "" }])).toEqual({ passed: 2, failed: 1, warned: 1 });
  });
});
