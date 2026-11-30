import type { Spec } from "@json-render/core";

import { iconLabel } from "@/lib/catalog/icon-labels";
import type { Tokens } from "@/lib/catalog/schema-parts";
import { resolveColors } from "@/lib/catalog/tokens-css";

import { colorDistance, contrastRatio, ensureContrast, mixHex } from "./color";

/**
 * UI best-practice rules applied to every generated specimen after schema
 * validation. Ids follow shadscan's rule catalog (shadscan.com) so the
 * vocabulary matches. Rules fix what they can deterministically; the rest
 * are reported as advisories and never block publishing.
 */

export type RuleStatus = "pass" | "fixed" | "advisory";
export interface RuleResult {
  id: RuleId;
  status: RuleStatus;
  notes: string[];
}
export interface UiRulesReport {
  results: RuleResult[];
  fixed: RuleId[];
  advisories: RuleId[];
}

export const RULE_IDS = [
  "color-contrast-passes",
  "icon-buttons-have-labels",
  "destructive-actions-confirmed",
  "custom-controls-have-labels",
  "heading-structure-sane",
  "button-group-holds-only-buttons",
] as const;
export type RuleId = (typeof RULE_IDS)[number];

/** WCAG 2.2 AA for normal-size text. */
export const MIN_TEXT_CONTRAST = 4.5;

type Element = { type: string; props: Record<string, unknown>; children?: string[] };
type Elements = Record<string, Element>;
type Ctx = { elements: Elements; root: string; order: string[] };

/** Controls whose accessible name comes from `label`; without one the renderer falls back to a generic name. */
const LABELLED_CONTROLS = new Set([
  "Toggle", "Slider", "Input", "Dropdown", "RadioGroup", "SegmentedControl", "Combobox", "NumberInput",
  "OtpInput", "DatePicker", "TimeInput", "ColorPicker", "Rating",
]);

/** Element keys in reading (depth-first) order from the root. */
function readingOrder(elements: Elements, root: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (k: string) => {
    if (seen.has(k) || !elements[k]) return;
    seen.add(k);
    out.push(k);
    for (const c of elements[k].children ?? []) walk(c);
  };
  walk(root);
  return out;
}

const ofType = (ctx: Ctx, type: string) => ctx.order.filter((k) => ctx.elements[k].type === type);

/* ---------------------------------------------------------------------- */

function colorContrast(ctx: Ctx): RuleResult {
  const rootEl = ctx.elements[ctx.root];
  const tokens = { ...(rootEl.props.tokens as Tokens) };
  const notes: string[] = [];
  let fixed = false;
  let unfixable = false;

  // Each text token and the surfaces it sits on. Foreground first: muted-foreground's fallback is derived from it.
  type Colors = ReturnType<typeof resolveColors>;
  type ColorKey = keyof Colors;
  const pairs: [ColorKey, ColorKey[]][] = [
    ["foreground", ["background", "surface", "muted"]],
    ["mutedForeground", ["background", "surface"]],
    ["primaryForeground", ["primary"]],
    ["accentForeground", ["accent"]],
  ];
  const ratio = (fg: string, bgs: string[]) => Math.min(...bgs.map((bg) => contrastRatio(fg, bg)));
  const set = (key: ColorKey, value: string, c: Colors) => {
    // surface/muted/border are blended from foreground + background: pin them so they keep their look.
    if (key === "foreground" || key === "background") {
      tokens.surface ??= c.surface;
      tokens.muted ??= c.muted;
      tokens.border ??= c.border;
    }
    (tokens as Record<string, unknown>)[key] = value;
  };
  const failing = new Set<string>();

  // A few passes: fixing one token can move colours derived from it.
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const [fgKey, bgKeys] of pairs) {
      const c = resolveColors(tokens, mixHex);
      const fg = c[fgKey];
      const bgs = bgKeys.map((k) => c[k]);
      const before = ratio(fg, bgs);
      if (before >= MIN_TEXT_CONTRAST) continue;

      // Candidates: recolour the text, or (when one surface is the problem) recolour that surface.
      // Keep whichever is the smallest visible change, so the style survives.
      const options: { key: ColorKey; from: string; to: string; after: number }[] = [];
      const moveFg = ensureContrast(fg, bgs, MIN_TEXT_CONTRAST);
      if (moveFg.ok) options.push({ key: fgKey, from: fg, to: moveFg.color, after: ratio(moveFg.color, bgs) });
      const bad = bgKeys.filter((k) => contrastRatio(fg, c[k]) < MIN_TEXT_CONTRAST);
      if (bad.length === 1) {
        const moveBg = ensureContrast(c[bad[0]], [fg], MIN_TEXT_CONTRAST);
        const others = bgKeys.filter((k) => k !== bad[0]).map((k) => c[k]);
        if (moveBg.ok && (!others.length || ratio(fg, others) >= MIN_TEXT_CONTRAST))
          options.push({ key: bad[0], from: c[bad[0]], to: moveBg.color, after: contrastRatio(fg, moveBg.color) });
      }
      const best = options.sort((a, b) => colorDistance(a.from, a.to) - colorDistance(b.from, b.to))[0];
      if (!best) {
        failing.add(`${fgKey} ${before.toFixed(2)}:1 on ${bgKeys.join("/")} — no in-style fix`);
        continue;
      }
      set(best.key, best.to, c);
      fixed = changed = true;
      notes.push(`${best.key} ${best.from} → ${best.to} (${fgKey} ${before.toFixed(2)}:1 → ${best.after.toFixed(2)}:1)`);
    }
    if (!changed) break;
  }
  const c0 = resolveColors(tokens, mixHex);
  for (const [fgKey, bgKeys] of pairs) {
    if (ratio(c0[fgKey], bgKeys.map((k) => c0[k])) < MIN_TEXT_CONTRAST) unfixable = true;
  }
  if (unfixable) notes.push(...failing);

  // Accent-toned text uses the accent colour itself; recolouring it would change the style, so only report it.
  const c = resolveColors(tokens, mixHex);
  const accentText = ofType(ctx, "Text").some((k) => ctx.elements[k].props.tone === "accent");
  if (accentText && contrastRatio(c.accent, c.background) < MIN_TEXT_CONTRAST) {
    notes.push(`accent text ${contrastRatio(c.accent, c.background).toFixed(2)}:1 on background`);
    unfixable = true;
  }

  if (fixed) ctx.elements[ctx.root] = { ...rootEl, props: { ...rootEl.props, tokens } };
  return { id: "color-contrast-passes", status: unfixable ? "advisory" : fixed ? "fixed" : "pass", notes };
}

function iconButtonsHaveLabels(ctx: Ctx): RuleResult {
  const notes: string[] = [];
  for (const k of ofType(ctx, "Button")) {
    const el = ctx.elements[k];
    if (el.props.label) continue;
    const label = iconLabel(el.props.icon) ?? "Button";
    ctx.elements[k] = { ...el, props: { ...el.props, label, iconOnly: el.props.icon ? true : el.props.iconOnly } };
    notes.push(`${k}: named "${label}"`);
  }
  return { id: "icon-buttons-have-labels", status: notes.length ? "fixed" : "pass", notes };
}

function destructiveActionsConfirmed(ctx: Ctx): RuleResult {
  const notes: string[] = [];
  for (const k of ofType(ctx, "ModalPreview")) {
    const el = ctx.elements[k];
    if (!el.props.destructive || el.props.cancelLabel) continue;
    ctx.elements[k] = { ...el, props: { ...el.props, cancelLabel: "Cancel" } };
    notes.push(`${k}: added a Cancel action`);
  }
  return { id: "destructive-actions-confirmed", status: notes.length ? "fixed" : "pass", notes };
}

function customControlsHaveLabels(ctx: Ctx): RuleResult {
  const notes = ctx.order
    .filter((k) => LABELLED_CONTROLS.has(ctx.elements[k].type) && !ctx.elements[k].props.label)
    .map((k) => `${k} (${ctx.elements[k].type}) has no label`);
  return { id: "custom-controls-have-labels", status: notes.length ? "advisory" : "pass", notes };
}

function headingStructureSane(ctx: Ctx): RuleResult {
  const levels = ofType(ctx, "Heading").map((k) => Number(ctx.elements[k].props.level ?? 2));
  const notes: string[] = [];
  if (levels.filter((l) => l === 1).length > 1) notes.push("more than one level-1 heading");
  levels.forEach((l, i) => {
    if (i > 0 && l - levels[i - 1] > 1) notes.push(`heading level jumps ${levels[i - 1]} → ${l}`);
  });
  return { id: "heading-structure-sane", status: notes.length ? "advisory" : "pass", notes };
}

function buttonGroupHoldsOnlyButtons(ctx: Ctx): RuleResult {
  const notes = ofType(ctx, "ButtonGroup").flatMap((k) =>
    (ctx.elements[k].children ?? []).filter((c) => ctx.elements[c] && ctx.elements[c].type !== "Button").map((c) => `${k} holds ${ctx.elements[c].type} "${c}"`),
  );
  return { id: "button-group-holds-only-buttons", status: notes.length ? "advisory" : "pass", notes };
}

const RULES: ((ctx: Ctx) => RuleResult)[] = [
  colorContrast,
  iconButtonsHaveLabels,
  destructiveActionsConfirmed,
  customControlsHaveLabels,
  headingStructureSane,
  buttonGroupHoldsOnlyButtons,
];

/** Apply every rule to a validated spec. Returns a fixed copy; the input is not mutated. */
export function applyUiRules(spec: Spec): { spec: Spec; report: UiRulesReport } {
  const elements = { ...(spec.elements as unknown as Elements) };
  const ctx: Ctx = { elements, root: spec.root, order: readingOrder(elements, spec.root) };
  const results = ctx.elements[ctx.root] ? RULES.map((rule) => rule(ctx)) : [];
  return {
    spec: { ...spec, elements: elements as unknown as Spec["elements"] },
    report: {
      results,
      fixed: results.filter((r) => r.status === "fixed").map((r) => r.id),
      advisories: results.filter((r) => r.status === "advisory").map((r) => r.id),
    },
  };
}

/** One-line summary for logs, e.g. "fixed: color-contrast-passes · advisory: custom-controls-have-labels". */
export function summarizeReport(r: UiRulesReport): string {
  const parts = [r.fixed.length ? `fixed: ${r.fixed.join(", ")}` : "", r.advisories.length ? `advisory: ${r.advisories.join(", ")}` : ""].filter(Boolean);
  return parts.join(" · ") || "all rules pass";
}
