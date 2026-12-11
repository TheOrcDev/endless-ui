import { z } from "zod";

import { SCRIPT_GUIDE } from "@/lib/agent/script";
import { specToCompact } from "@/lib/ai/compact-format";
import { specToJsonl } from "@/lib/ai/spec-stream";
import { defs } from "@/lib/catalog/defs";
import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";
import { BACKDROPS, FONTS, ICONS, PRESETS, skin as skinSchema, tokens as tokensSchema } from "@/lib/catalog/schema-parts";

import type { Pick } from "./deck/pick";

/* ------------------------------------------------------------------------ */
/* Compact type printer: JSON Schema (from Zod) → TypeScript-ish one-liners. */
/* ------------------------------------------------------------------------ */

type JSONSchema = {
  type?: string | string[];
  enum?: unknown[];
  anyOf?: JSONSchema[];
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  const?: unknown;
};

const NAMED_ENUMS: [string, readonly string[]][] = [
  ["Icon", ICONS],
  ["Preset", PRESETS],
  ["Font", FONTS],
  ["Backdrop", BACKDROPS],
];

const sameSet = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x) => b.includes(x as string));

function isNullable(s: JSONSchema) {
  return (s.anyOf?.some((x) => x.type === "null") ?? false) || (Array.isArray(s.type) && s.type.includes("null"));
}

function strip(s: JSONSchema): JSONSchema {
  if (s.anyOf) {
    const rest = s.anyOf.filter((x) => x.type !== "null");
    return rest.length === 1 ? rest[0] : { anyOf: rest };
  }
  if (Array.isArray(s.type)) return { ...s, type: s.type.find((t) => t !== "null") };
  return s;
}

const SKIN_JSON = JSON.stringify(z.toJSONSchema(skinSchema.unwrap().unwrap()));
const TOKENS_JSON = JSON.stringify(z.toJSONSchema(tokensSchema));

function printType(raw: JSONSchema): string {
  const s = strip(raw);
  const json = JSON.stringify({ ...s, $schema: undefined });
  if (json === JSON.stringify({ ...JSON.parse(SKIN_JSON), $schema: undefined })) return "Skin";
  if (json === JSON.stringify({ ...JSON.parse(TOKENS_JSON), $schema: undefined })) return "Tokens";
  if (s.anyOf) return s.anyOf.map(printType).join(" | ");
  if (s.const !== undefined) return JSON.stringify(s.const);
  if (s.enum) {
    const named = NAMED_ENUMS.find(([, vals]) => sameSet(vals, s.enum!));
    return named ? named[0] : s.enum.map((v) => JSON.stringify(v)).join("|");
  }
  switch (s.type) {
    case "string":
      if (s.pattern?.includes("0-9a-fA-F")) return "Hex";
      if (s.pattern) return `string /${s.pattern}/`;
      return s.maxLength ? `string≤${s.maxLength}` : "string";
    case "number":
    case "integer": {
      const base = s.type === "integer" ? "int" : "number";
      return s.minimum !== undefined && s.maximum !== undefined ? `${base} ${s.minimum}–${s.maximum}` : base;
    }
    case "boolean":
      return "boolean";
    case "array": {
      const range = s.minItems !== undefined || s.maxItems !== undefined ? ` (${s.minItems ?? 0}–${s.maxItems ?? "∞"})` : "";
      return `${printType(s.items ?? {})}[]${range}`;
    }
    case "object":
      return printObject(s);
    default:
      return "unknown";
  }
}

function printObject(s: JSONSchema): string {
  const req = new Set(s.required ?? []);
  const parts = Object.entries(s.properties ?? {}).map(([k, v]) => `${k}${req.has(k) && !isNullable(v) ? "" : "?"}: ${printType(v)}`);
  return `{ ${parts.join(", ")} }`;
}

export function componentReference(): string {
  const lines = Object.entries(defs).map(([name, d]) => {
    const schema = z.toJSONSchema(d.props) as JSONSchema;
    return `- ${name} ${printObject(schema)}\n  ${d.description}`;
  });
  const types = [
    `Hex = "#RRGGBB" or "#RRGGBBAA"`,
    `Tokens = ${printObject(z.toJSONSchema(tokensSchema) as JSONSchema)}`,
    `Skin = ${printObject(z.toJSONSchema(skinSchema.unwrap().unwrap()) as JSONSchema)}  (per-element override of the specimen's presets/tone)`,
    ...NAMED_ENUMS.map(([n, vals]) => `${n} = ${vals.map((v) => JSON.stringify(v)).join("|")}`),
  ];
  return `TYPES\n${types.join("\n")}\n\nCOMPONENTS (props; "?" = optional)\n${lines.join("\n")}`;
}

/* ------------------------------------------------------------------------ */
/* System prompt — byte-identical across calls so providers can cache it.    */
/* ------------------------------------------------------------------------ */

const EXAMPLE = FIXTURE_SPECIMENS.find((f) => f.style === "glassmorphism")!;

/**
 * What the model writes. `jsonl` (default): one SpecStream JSON Patch per line.
 * `compact`: one JSON array per element, ~15–25% fewer output tokens; the
 * patch writer turns it back into patches (lib/ai/compact-format.ts).
 */
export type OutputFormat = "jsonl" | "compact";

export function outputFormat(): OutputFormat {
  return process.env.GENERATION_FORMAT?.trim() === "compact" ? "compact" : "jsonl";
}

const FORMAT_TEXT: Record<OutputFormat, { intro: string; lines: string; script: string; example: () => string }> = {
  jsonl: {
    intro: `You output ONE specimen as JSONL: one RFC 6902 JSON Patch operation per line that builds a json-render spec { root, elements }. Each element is { "type": <component>, "props": {...}, "children": [<element keys>] }.`,
    lines: `2. Line 1: {"op":"add","path":"/root","value":"specimen"}
3. Line 2: the Specimen element at /elements/specimen. It sets the entire style.
4. Then add every other element at /elements/<key>, parents before children, in reading order, so the UI fills in progressively. Every key listed in a "children" array must be added. Keys are short kebab-case and unique.`,
    script: `{"op":"add","path":"/script","value":[{"ref":"<exact visible label, title, tab or option text>","action":"<action>","args":[...]}, ...]}`,
    example: () => specToJsonl(EXAMPLE.spec).trim(),
  },
  compact: {
    intro: `You output ONE specimen as compact JSONL: one JSON array per line, each adding one element of a json-render spec { root, elements }. An element line is ["<key>","<component>",{props},[<child keys>]]; leave the children array out when there are none.`,
    lines: `2. Line 1: the Specimen element, key "specimen". It is the root and sets the entire style.
3. Then one line per element, parents before children, in reading order, so the UI fills in progressively.
4. Every key listed in a children array must be added. Keys are short kebab-case and unique.`,
    script: `["$script",[{"ref":"<exact visible label, title, tab or option text>","action":"<action>","args":[...]}, ...]]`,
    example: () => specToCompact(EXAMPLE.spec).trim(),
  },
};

export function systemPrompt(format: OutputFormat = "jsonl"): string {
  const f = FORMAT_TEXT[format];
  return `You are the art director and front-end engineer of "Endless UI", a live wall where one UI component specimen after another is built in a different visual style.

${f.intro}

OUTPUT RULES (strict)
1. Output ONLY JSONL lines. No prose, no markdown, no code fences, no comments.
${f.lines}
5. Use ONLY the components and props listed below. Never use $state, $bindState, $cond, repeat, visible, watch or on. Props must match their types exactly; omit optional props you don't need.
6. Colours are hex only. Ensure strong contrast between foreground and background, and between primary and primaryForeground.
7. At most 40 elements, nesting depth at most 6. Exactly one Specimen, always the root.
8. Copy is short, witty and on-theme (English). No real brands, trademarks, people or URLs.
9. LAST LINE: an interaction script — the UI SDK agent bridge plays it in every viewer's browser right after you finish, so the audience watches you use what you built:
   ${f.script}
   2–5 steps that show off the specimen's behaviour (change a value, flip a switch, pick an option, move a slider). Labels must be unique within this specimen. Never press buttons or open dialogs.
   Actions: ${SCRIPT_GUIDE}

DESIGN RULES
- Commit fully to the requested style through tokens, font, backdrop and presets; every surface inherits them.
- Show the requested component in 2–4 variants or states, arranged the way the COMPOSITION asks. Use Label captions ("Default", "Hover", "Disabled") only when the composition says so. Keep it to one focused component family; supporting elements are fine.
- Set the Specimen's "layout" to the one the COMPOSITION names.
- All copy (titles, labels, options, values) comes from the SUBJECT, specific and concrete — never generic "Settings", "Studio" or "Dashboard" filler.
- presets compose (max 3): glass (needs a vivid backdrop), pixel-border + pixel-shadow (8-bit), hard-offset-shadow (brutalism), neumorphic (pale single colour), crt-scanlines, neon-glow (dark bg + bright primary), bevel-3d (90s desktop), paper, chrome-gradient (Y2K), clay, noise, outline-only, inset, gold-foil, gradient-border, sketch (hand-drawn), long-shadow, emboss, duotone (two-ink).
- More character: halftone/topo/aurora/sunburst backdrops; tokens.borderStyle dashed (stitching), dotted (perforation), double (frames); textCase "uppercase" + tracking "wide" for signage.

UI RULES (accessibility and best practice — checked after you finish)
- Text contrast ≥ 4.5:1 for every text/surface token pair (incl. primaryForeground on primary, accentForeground on accent), even in neon, pastel and glass styles.
- Every input-like control has a short visible label; a placeholder is not a label.
- Icon-only Button: set "label" (what it does, e.g. "Delete") and "iconOnly": true.
- A destructive ModalPreview always has a cancelLabel.
- Headings: at most one level 1, then 2, then 3, with no skipped levels.
- ButtonGroup holds only Buttons; disabled examples stay readable.

${componentReference()}

EXAMPLE (glassmorphism toggles):
${f.example()}`;
}

export const SYSTEM_PROMPT = systemPrompt("jsonl");

/* ------------------------------------------------------------------------ */
/* Per-block user prompt + the human-readable "copy prompt".                 */
/* ------------------------------------------------------------------------ */

function styleBlock(p: Pick, format: OutputFormat): string {
  const [a, b] = p.styles;
  const describe = (s: typeof a, i: number) =>
    `${s.name}: ${s.brief}\nPalette: ${p.palettes[i] ?? s.palettes[0]}. Suggested fonts: ${s.fonts.join(", ")}. Suggested presets: ${s.presets.join(", ") || "none"}. Suggested backdrops: ${s.backdrops.join(", ")}.`;
  if (p.mode === "remix") return `STYLE — a remix of two styles, blended into one coherent look:\nA) ${describe(a, 0)}\nB) ${describe(b, 1)}`;
  if (p.mode === "invent")
    return `STYLE — INVENT a brand-new named visual style (not a common one). Loosely inspired by, but clearly different from:\n${describe(a, 0)}\nBefore line 1, output: ${format === "compact" ? `["$meta",{"styleLabel":"<your style name, max 32 chars>"}]` : `{"op":"add","path":"/meta","value":{"styleLabel":"<your style name, max 32 chars>"}}`}`;
  return `STYLE — ${describe(a, 0)}`;
}

export function buildUserPrompt(p: Pick, format: OutputFormat = "jsonl"): string {
  const c = p.composition;
  return [
    `COMPONENT — ${p.component.name}: ${p.component.brief}\nFocus on: ${p.component.focus.join(", ")}.`,
    styleBlock(p, format),
    `COMPOSITION — ${c.name}: ${c.brief}\nSpecimen layout: "${c.layout}". ${c.captions ? "Caption each variant with a Label." : "No variant captions."}`,
    `SUBJECT — ${p.subject}. Every title, label, option and value belongs to it.`,
    ...(p.twist ? [`TWIST — ${p.twist}`] : []),
    "Build the specimen now.",
  ].join("\n\n");
}

/** Stored with the spec so the picker can avoid repeating compositions and subjects. */
export function briefOf(p: Pick) {
  return { composition: p.composition.id, subject: p.subject, twist: p.twist, palettes: p.palettes };
}

/** Short, human-readable brief shown behind "Copy prompt". */
export function buildCopyPrompt(p: Pick, styleLabel = p.styleLabel): string {
  const style =
    p.mode === "remix"
      ? `a ${p.styles[0].name} style blended with ${p.styles[1].name}`
      : p.mode === "invent" && styleLabel === p.styleLabel
        ? `a newly invented style loosely based on ${p.styles[0].name}`
        : `a ${styleLabel} style`;
  const look = p.styles.map((s) => s.brief.replace(/\.$/, "")).join("; ");
  return `Design a ${p.component.name.toLowerCase()} UI specimen for ${p.subject}, laid out as a ${p.composition.name.toLowerCase()}, in ${style}. ${look}. ${p.component.brief}`;
}
