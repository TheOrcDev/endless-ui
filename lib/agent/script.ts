import type { Spec } from "@json-render/core";
import { z } from "zod";

/**
 * An interaction script: what the AI does with its own specimen, played in
 * every viewer's browser through UI SDK's agent bridge (`agent.act`).
 * Only state-changing actions — never press/run (no links, no dialogs).
 */
export const SCRIPT_ACTIONS = [
  "setValue",
  "setChecked",
  "setPressed",
  "setOpen",
  "setQuery",
  "increment",
  "decrement",
  "next",
  "previous",
  "open",
  "close",
  "toggle",
] as const;

const arg = z.union([z.string().max(60), z.number().min(-1e6).max(1e6), z.boolean(), z.array(z.string().max(40)).max(5)]);

export const scriptStep = z.object({
  ref: z.string().min(1).max(40),
  action: z.enum(SCRIPT_ACTIONS),
  args: z.array(arg).max(2).nullish(),
});
export type ScriptStep = z.infer<typeof scriptStep>;
export const MAX_SCRIPT_STEPS = 6;

/** Default accessible names our components give the bridge when no label is set. */
const DEFAULT_NAMES: Record<string, string[]> = {
  Tabs: ["Tabs"],
  Calendar: ["Calendar"],
  Rating: ["Rating"],
  SegmentedControl: ["Options"],
  RadioGroup: ["Options"],
  Toolbar: ["Toolbar"],
  Accordion: ["Questions"],
  Listbox: ["Options"],
  ColorPicker: ["Colour"],
  OtpInput: ["Verification code"],
  Slider: ["Value"],
  Toggle: ["Toggle"],
};

/** Every name a script step may use as `ref` for this spec (lower-cased). */
export function addressableNames(spec: Spec): Set<string> {
  const names = new Set<string>();
  const add = (v: unknown) => typeof v === "string" && v.trim() && names.add(v.trim().toLowerCase());
  const walk = (v: unknown) => {
    if (typeof v === "string") add(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => k !== "tokens" && k !== "skin" && walk(x));
  };
  for (const el of Object.values(spec.elements ?? {})) {
    (DEFAULT_NAMES[el.type] ?? []).forEach(add);
    walk(el.props);
  }
  return names;
}

/** Keep only well-formed steps whose ref names something in this spec. */
export function sanitizeScript(raw: unknown, spec: Spec): { steps: ScriptStep[]; dropped: number } {
  if (!Array.isArray(raw)) return { steps: [], dropped: raw === undefined ? 0 : 1 };
  const names = addressableNames(spec);
  const steps: ScriptStep[] = [];
  let dropped = 0;
  for (const s of raw.slice(0, MAX_SCRIPT_STEPS)) {
    const parsed = scriptStep.safeParse(s);
    if (parsed.success && names.has(parsed.data.ref.trim().toLowerCase())) steps.push(parsed.data);
    else dropped++;
  }
  return { steps, dropped: dropped + Math.max(0, raw.length - MAX_SCRIPT_STEPS) };
}
