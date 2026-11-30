import type { AgentComponent, AgentStep } from "@ui-sdk/react/agent";

import { DEFAULT_NAMES } from "./script";

/**
 * "Test UI": a test plan derived from UI SDK's `agent.snapshot()` for one
 * specimen. Each test drives a control through the agent bridge (`act`),
 * reads it back from a fresh snapshot and reports what happened. Pure: all
 * bridge access goes through `TestIO`, so tests run against a fake in unit
 * tests and against the real bridge in the browser.
 */

export type TestStatus = "pass" | "fail" | "warn";
export interface TestOutcome {
  status: TestStatus;
  detail: string;
}

type ActResult = { ok: boolean; error?: { step: number; message: string } };
export interface TestIO {
  act(steps: AgentStep[]): Promise<ActResult>;
  /** Current state of one component, from a fresh snapshot. */
  read(ref: string): AgentComponent | undefined;
  /** Choices of a list whose items aren't in the snapshot. */
  items(ref: string): Promise<{ value: string; label: string }[]>;
  /** Put every agent change back; resolves with what couldn't be restored. */
  restore(): Promise<unknown[]>;
}

export interface UiTest {
  id: string;
  /** Short sentence shown while it runs, e.g. "Wi-Fi toggles". */
  title: string;
  /** Component the test touches (for the highlight), when there is one. */
  ref?: string;
  label?: string;
  run(io: TestIO): Promise<TestOutcome>;
}

export const MAX_TESTS = 12;

const GENERIC_NAMES = new Set(Object.values(DEFAULT_NAMES).flat().map((n) => n.toLowerCase()));
/** Components that open a modal over the page: opening them would steal the viewer's focus. */
const MODAL = new Set(["alert-dialog", "dialog", "drawer"]);
const REDACTED = "[redacted]";

const pass = (detail: string): TestOutcome => ({ status: "pass", detail });
const fail = (detail: string): TestOutcome => ({ status: "fail", detail });
const warn = (detail: string): TestOutcome => ({ status: "warn", detail });

const name = (c: AgentComponent) => c.label?.trim() || c.component;
const has = (c: AgentComponent, action: string) => c.actions.includes(action);
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : null);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b) || (num(a) !== null && num(a) === num(b)) || (typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase());
const show = (v: unknown): string => (Array.isArray(v) ? v.map(show).join(", ") : typeof v === "boolean" ? (v ? "on" : "off") : v == null ? "empty" : String(v));
const failed = (r: ActResult, what: string) => fail(`${what}: ${r.error?.message ?? "the bridge refused"}`);

/* ---- one test per control ------------------------------------------------ */

function toggleTest(c: AgentComponent, key: "checked" | "pressed"): UiTest {
  const action = key === "checked" ? "setChecked" : "setPressed";
  return {
    id: `${c.ref}-${key}`,
    title: `${name(c)} toggles`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const target = !c[key];
      const r = await io.act([{ ref: c.ref, action, args: [target] }]);
      if (!r.ok) return failed(r, `couldn't switch ${name(c)}`);
      const now = io.read(c.ref)?.[key];
      return now === target ? pass(`switched ${show(c[key])} → ${show(target)}`) : fail(`asked for ${show(target)}, it reads ${show(now)}`);
    },
  };
}

function pickTest(c: AgentComponent): UiTest {
  return {
    id: `${c.ref}-pick`,
    title: `${name(c)} picks an option`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const items = c.items?.length ? c.items : await io.items(c.ref);
      const current = Array.isArray(c.value) ? c.value : [c.value];
      const choice = items.find((i) => !current.some((v) => same(v, i.value) || same(v, i.label)));
      if (!choice) return warn(`no other option to pick`);
      const arg = c.multiple || Array.isArray(c.value) ? [choice.value] : choice.value;
      const r = await io.act([{ ref: c.ref, action: "setValue", args: [arg] }]);
      if (!r.ok) return failed(r, `couldn't pick "${choice.label}"`);
      const now = io.read(c.ref)?.value;
      const ok = Array.isArray(now) ? now.some((v) => same(v, choice.value)) : same(now, choice.value) || same(now, choice.label);
      return ok ? pass(`picked "${choice.label}"`) : fail(`picked "${choice.label}", it reads ${show(now)}`);
    },
  };
}

function rangeTest(c: AgentComponent): UiTest {
  const min = num(c.min) ?? 0;
  const max = num(c.max) ?? 100;
  const step = num(c.step) ?? 1;
  return {
    id: `${c.ref}-range`,
    title: `${name(c)} stays within ${min}–${max}`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      // Push past the maximum: a well-behaved control clamps it or refuses it.
      const over = max + Math.max(step, (max - min) / 2);
      const r = await io.act([{ ref: c.ref, action: "setValue", args: [over] }]);
      const after = num(io.read(c.ref)?.value);
      if (after !== null && after > max) return fail(`accepted ${after}, above its max ${max}`);
      const clamp = r.ok ? `clamped ${over} to ${after}` : `refused ${over}`;
      if (!has(c, "decrement")) return pass(clamp);
      const before = num(io.read(c.ref)?.value);
      const d = await io.act([{ ref: c.ref, action: "decrement" }]);
      const now = num(io.read(c.ref)?.value);
      if (!d.ok || before === null || now === null) return d.ok ? pass(clamp) : failed(d, "couldn't step down");
      return Math.abs(before - now - step) < 1e-9 ? pass(`${clamp}, then stepped down to ${now}`) : fail(`stepped from ${before} to ${now}, expected −${step}`);
    },
  };
}

function ratingTest(c: AgentComponent): UiTest {
  const max = num(c.max) ?? 5;
  return {
    id: `${c.ref}-rate`,
    title: `${name(c)} rates`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const target = num(c.value) === max ? 1 : max;
      const r = await io.act([{ ref: c.ref, action: "setValue", args: [target] }]);
      if (!r.ok) return failed(r, `couldn't rate ${target}`);
      const now = io.read(c.ref)?.value;
      return same(now, target) ? pass(`rated ${target} of ${max}`) : fail(`rated ${target}, it reads ${show(now)}`);
    },
  };
}

function textTest(c: AgentComponent): UiTest {
  const secret = c.value === REDACTED || /code|password|pin/i.test(c.label ?? "") || c.component === "otp-input";
  const text = secret ? "246810" : c.component === "color-picker" ? "#22c55e" : "Typed by the agent";
  return {
    id: `${c.ref}-type`,
    title: secret ? `${name(c)} keeps its value secret` : c.component === "color-picker" ? `${name(c)} takes a colour` : `${name(c)} accepts typing`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const r = await io.act([{ ref: c.ref, action: "setValue", args: [text] }]);
      if (!r.ok) return failed(r, `couldn't enter "${text}"`);
      const now = io.read(c.ref)?.value;
      if (secret) {
        // History can't restore a redacted value, so put an empty secret field back ourselves.
        if (!c.value && has(c, "clear")) await io.act([{ ref: c.ref, action: "clear" }]);
        return now === REDACTED ? pass(`filled it in, the bridge shows only ${REDACTED}`) : warn(`filled it in, but the value is readable (${show(now)})`);
      }
      return same(now, text) ? pass(`entered "${text}"`) : fail(`entered "${text}", it reads ${show(now)}`);
    },
  };
}

function openTest(c: AgentComponent): UiTest {
  return {
    id: `${c.ref}-open`,
    title: `${name(c)} opens and closes`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const o = await io.act([{ ref: c.ref, action: "setOpen", args: [true] }]);
      if (!o.ok) return failed(o, "couldn't open it");
      const opened = io.read(c.ref)?.open === true;
      const x = await io.act([{ ref: c.ref, action: "setOpen", args: [false] }]);
      const closed = io.read(c.ref)?.open === false;
      if (!opened) return fail("asked it to open, it stayed closed");
      if (!x.ok || !closed) return fail("opened, but didn't close again");
      return pass("opened, then closed");
    },
  };
}

function sectionTest(c: AgentComponent): UiTest {
  return {
    id: `${c.ref}-section`,
    title: `${name(c)} expands a section`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const open = Array.isArray(c.value) ? (c.value as unknown[]) : [];
      const closed = (c.items ?? []).find((i) => !open.some((v) => same(v, i.value)));
      if (!closed) return warn("every section is already open");
      const r = await io.act([{ ref: c.ref, action: "open", args: [closed.value] }]);
      if (!r.ok) return failed(r, `couldn't open "${closed.label}"`);
      const now = io.read(c.ref)?.value;
      return Array.isArray(now) && now.some((v) => same(v, closed.value)) ? pass(`opened "${closed.label}"`) : fail(`opened "${closed.label}", it reads ${show(now)}`);
    },
  };
}

function monthTest(c: AgentComponent): UiTest {
  return {
    id: `${c.ref}-month`,
    title: `${name(c)} pages through months`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const start = c.month;
      const n = await io.act([{ ref: c.ref, action: "next" }]);
      const moved = io.read(c.ref)?.month;
      const p = await io.act([{ ref: c.ref, action: "previous" }]);
      const back = io.read(c.ref)?.month;
      if (!n.ok || !p.ok) return failed(n.ok ? p : n, "couldn't change month");
      if (same(moved, start)) return fail(`next month stayed on ${show(start)}`);
      return same(back, start) ? pass(`${show(start)} → ${show(moved)} → back`) : fail(`came back to ${show(back)}, not ${show(start)}`);
    },
  };
}

function lockedTest(c: AgentComponent): UiTest {
  const action = "checked" in c ? "setChecked" : "pressed" in c ? "setPressed" : c.component === "button" ? "press" : "setValue";
  const args = action === "setChecked" ? [!c.checked] : action === "setPressed" ? [!c.pressed] : action === "press" ? [] : ["x"];
  return {
    id: `${c.ref}-locked`,
    title: `${name(c)} stays locked`,
    ref: c.ref,
    label: c.label,
    async run(io) {
      const r = await io.act([{ ref: c.ref, action, args }]);
      const now = io.read(c.ref);
      const unchanged = same(now?.value, c.value) && same(now?.checked, c.checked) && same(now?.pressed, c.pressed);
      return !r.ok && unchanged ? pass("disabled: the agent can't change it") : fail("it's marked disabled, but the agent changed it");
    },
  };
}

/** The best single test for one control, if it has a testable behaviour. */
function testFor(c: AgentComponent): UiTest | null {
  if (c.offPage || c.ref === "more") return null;
  if (c.disabled) return lockedTest(c);
  if (has(c, "setChecked") && typeof c.checked === "boolean") return toggleTest(c, "checked");
  if (has(c, "setPressed") && typeof c.pressed === "boolean") return toggleTest(c, "pressed");
  if (c.component === "calendar" && has(c, "next") && has(c, "previous")) return monthTest(c);
  if (c.component === "accordion" && has(c, "open")) return sectionTest(c);
  if (c.component === "rating" && has(c, "setValue")) return ratingTest(c);
  if (has(c, "setValue") && c.max !== undefined && num(c.value) !== null) return rangeTest(c);
  if (has(c, "setValue") && (c.items?.length || ["select", "combobox", "listbox", "radio-group", "segmented-control", "tabs", "command"].includes(c.component)))
    return pickTest(c);
  if (has(c, "setValue") && ["input", "textarea", "otp-input", "password-input", "color-picker"].includes(c.component)) return textTest(c);
  if (has(c, "setOpen") && typeof c.open === "boolean" && !MODAL.has(c.component)) return openTest(c);
  return null;
}

function namesTest(components: AgentComponent[]): UiTest {
  return {
    id: "names",
    title: "Every control has a name",
    async run() {
      const generic = components.filter((c) => !c.label?.trim() || GENERIC_NAMES.has(c.label.trim().toLowerCase()));
      if (!generic.length) return pass(`${components.length} controls, all named for screen readers`);
      return warn(`${generic.length} of ${components.length} use a generic name: ${[...new Set(generic.map((c) => `"${c.label ?? c.component}"`))].slice(0, 3).join(", ")}`);
    },
  };
}

function restoreTest(components: AgentComponent[]): UiTest {
  return {
    id: "restore",
    title: "Everything goes back",
    async run(io) {
      await io.restore();
      // Judge by what the controls show now. (History reports redacted secret fields as not
      // restorable even when their own test already cleared them.) A pre-filled secret can't be read back, so skip it.
      const drift = components.filter((c) => {
        const now = io.read(c.ref);
        if (!now || c.value === REDACTED) return false;
        return !(same(now.value, c.value) && same(now.checked, c.checked) && same(now.pressed, c.pressed));
      });
      if (drift.length) return fail(`${drift.length} control(s) didn't return to where they started: ${drift.slice(0, 3).map((c) => name(c)).join(", ")}`);
      return pass("undid every agent change: the block is as it was");
    },
  };
}

/** Plan the tests for one specimen's controls (a snapshot scoped to that card). */
export function planTests(snapshot: AgentComponent[]): UiTest[] {
  const controls = snapshot.filter((c) => !c.offPage && c.ref !== "more" && c.component !== "more");
  const perControl = controls.map(testFor).filter((t): t is UiTest => t !== null).slice(0, MAX_TESTS - 2);
  return [namesTest(controls), ...perControl, restoreTest(controls)];
}

export function summarize(results: TestOutcome[]): { passed: number; failed: number; warned: number } {
  return {
    passed: results.filter((r) => r.status === "pass").length,
    failed: results.filter((r) => r.status === "fail").length,
    warned: results.filter((r) => r.status === "warn").length,
  };
}
