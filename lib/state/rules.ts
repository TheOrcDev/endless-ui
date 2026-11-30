/**
 * Which controls share their state with everyone, and which values are
 * allowed. The server checks every write against the block's stored spec
 * with these rules, so a client can only ever set a control to something
 * the specimen itself offers.
 *
 * Free text is never shared (Input, OTP, Command, TokenInput): broadcasting
 * strangers' typing to everyone is an abuse vector, and there's no
 * moderation in this demo by design. Open/closed popups aren't shared either.
 */
import type { Spec } from "@json-render/core";

import { ELEMENT_KEY } from "@/lib/presence/protocol";

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Check = { ok: true; value: Json } | { ok: false; error: string };

type Props = Record<string, unknown>;
type Rule = (props: Props, value: unknown) => Check;

const ok = (value: Json): Check => ({ ok: true, value });
const bad = (error: string): Check => ({ ok: false, error });

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const labelsOf = (v: unknown, field = "label"): string[] =>
  Array.isArray(v) ? v.map((x) => (x && typeof x === "object" ? (x as Props)[field] : undefined)).filter((x): x is string => typeof x === "string") : [];

const boolean: Rule = (_p, v) => (typeof v === "boolean" ? ok(v) : bad("expected true or false"));

const oneOf =
  (choices: (p: Props) => string[], nullable = true): Rule =>
  (p, v) => {
    if (v === null && nullable) return ok(null);
    return typeof v === "string" && choices(p).includes(v) ? ok(v) : bad("not one of the options");
  };

const someOf =
  (choices: (p: Props) => string[]): Rule =>
  (p, v) => {
    if (!Array.isArray(v)) return bad("expected a list");
    const c = choices(p);
    if (v.length > c.length || !v.every((x) => typeof x === "string" && c.includes(x))) return bad("not a subset of the options");
    return new Set(v).size === v.length ? ok(v as string[]) : bad("duplicate options");
  };

const numberIn =
  (lo: (p: Props) => number, hi: (p: Props) => number, { nullable = false, integer = false } = {}): Rule =>
  (p, v) => {
    if (v === null && nullable) return ok(null);
    if (typeof v !== "number" || !Number.isFinite(v)) return bad("expected a number");
    if (integer && !Number.isInteger(v)) return bad("expected a whole number");
    return v >= lo(p) && v <= hi(p) ? ok(v) : bad("out of range");
  };

const pattern =
  (re: RegExp, nullable = true): Rule =>
  (_p, v) => {
    if (v === null && nullable) return ok(null);
    return typeof v === "string" && re.test(v) ? ok(v) : bad("bad format");
  };

const options = (p: Props) => strings(p.options);
const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);

/** component type → state key → rule. Keys match the UI SDK prop each part controls. */
const RULES: Record<string, Record<string, Rule>> = {
  Dropdown: { value: oneOf(options) },
  Listbox: {
    value: (p, v) => (p.multiple ? someOf((q) => labelsOf(q.items))(p, v) : oneOf((q) => labelsOf(q.items))(p, v)),
  },
  Toggle: { checked: boolean },
  Checkbox: { checked: boolean },
  RadioGroup: { value: oneOf(options) },
  Slider: { value: numberIn(() => 0, () => 100) },
  Tabs: { value: oneOf((p) => labelsOf(p.tabs)) },
  Accordion: { value: someOf((p) => labelsOf(p.items, "title")) },
  Calendar: {
    value: (p, v) => {
      if (v === null) return ok(null);
      const range = p.selected != null && p.rangeEnd != null;
      if (range) {
        return Array.isArray(v) && v.length === 2 && v.every((d) => typeof d === "string" && ISO_DATE.test(d)) ? ok(v as string[]) : bad("expected [start, end] dates");
      }
      return typeof v === "string" && ISO_DATE.test(v) ? ok(v) : bad("expected a date");
    },
  },
  ColorPicker: { value: pattern(HEX, false) },
  Rating: { value: numberIn(() => 0, (p) => num(p.max, 5), { nullable: true }) },
  SegmentedControl: { value: oneOf(options) },
  Combobox: { value: (p, v) => (p.multiple ? someOf(options)(p, v) : oneOf(options)(p, v)) },
  NumberInput: { value: numberIn((p) => num(p.min, -9999), (p) => num(p.max, 9999), { nullable: true }) },
  DatePicker: { value: pattern(ISO_DATE) },
  TimeInput: { value: pattern(TIME) },
  Pagination: { page: numberIn(() => 1, (p) => num(p.pageCount, 1), { integer: true }) },
};

/** Toolbar toggles are addressed one by one: `pressed.<index>`. */
function toolbarRule(key: string): Rule | null {
  const m = /^pressed\.(\d{1,2})$/.exec(key);
  if (!m) return null;
  const i = Number(m[1]);
  return (p, v) => {
    const item = Array.isArray(p.items) ? (p.items[i] as Props | undefined) : undefined;
    if (!item?.toggle) return bad("not a toggle");
    return boolean(p, v);
  };
}

function ruleFor(type: string, key: string): Rule | null {
  if (type === "Toolbar") return toolbarRule(key);
  return RULES[type]?.[key] ?? null;
}

/** True when this component type shares any state (used by tests and docs). */
export const SHARED_TYPES = [...Object.keys(RULES), "Toolbar"].sort();

/**
 * Check one write against the specimen: the element must exist, share that
 * key, not be disabled, and the value must be one the specimen offers.
 */
export function checkStateWrite(spec: Spec, elKey: string, key: string, value: unknown): Check {
  if (!ELEMENT_KEY.test(elKey)) return bad("bad element key");
  const el = spec.elements?.[elKey] as { type?: string; props?: Props } | undefined;
  if (!el?.type) return bad("no such element");
  const rule = ruleFor(el.type, key);
  if (!rule) return bad(`${el.type} doesn't share "${key}"`);
  const props = el.props ?? {};
  if (props.disabled === true) return bad("element is disabled");
  return rule(props, value);
}

/** Stable map key for one control's state, used on the client. */
export const stateId = (blockId: number, elKey: string, key: string) => `${blockId}\u0000${elKey}\u0000${key}`;
