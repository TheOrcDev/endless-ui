import type { Spec } from "@json-render/core";
import type { z } from "zod";

import { type ScriptStep, sanitizeScript } from "@/lib/agent/script";
import { defs } from "@/lib/catalog/defs";

export const MAX_ELEMENTS = 40;
export const MAX_DEPTH = 6;
const ALLOWED_ELEMENT_KEYS = new Set(["type", "props", "children"]);
const URL_RE = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|dev|app|ai)\b)/i;

export type ValidationResult =
  | { ok: true; spec: Spec; styleLabel: string | null; elementCount: number; script: ScriptStep[]; scriptDropped: number }
  | { ok: false; errors: string[] };

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** Validate a model-produced spec and return a sanitized copy. */
export function validateSpec(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== "object") return { ok: false, errors: ["spec is not an object"] };
  const raw = input as { root?: unknown; elements?: unknown; meta?: unknown; script?: unknown; [k: string]: unknown };

  const extra = Object.keys(raw).filter((k) => !["root", "elements", "meta", "script"].includes(k));
  if (extra.length) errors.push(`unexpected top-level keys: ${extra.join(", ")}`);

  let styleLabel: string | null = null;
  if (raw.meta !== undefined) {
    const label = (raw.meta as { styleLabel?: unknown })?.styleLabel;
    if (typeof label === "string" && label.trim().length > 0 && label.length <= 40 && !URL_RE.test(label)) styleLabel = label.trim();
    else errors.push("meta.styleLabel must be a short string");
  }

  if (typeof raw.root !== "string" || !raw.root) return { ok: false, errors: [...errors, "missing root"] };
  if (!raw.elements || typeof raw.elements !== "object") return { ok: false, errors: [...errors, "missing elements"] };
  const elements = raw.elements as Record<string, unknown>;
  const rootKey = raw.root;
  if (!elements[rootKey]) return { ok: false, errors: [...errors, `root "${rootKey}" is not defined`] };

  // Walk from the root: reachability, depth, cycles, dangling children.
  const out: Spec["elements"] = {};
  let maxDepth = 0;
  const visit = (key: string, depth: number, path: Set<string>) => {
    if (path.has(key)) {
      errors.push(`cycle at "${key}"`);
      return;
    }
    if (out[key]) return; // shared child: validated once
    const el = elements[key] as Record<string, unknown> | undefined;
    if (!el || typeof el !== "object") {
      errors.push(`child "${key}" is not defined`);
      return;
    }
    maxDepth = Math.max(maxDepth, depth);
    const badKeys = Object.keys(el).filter((k) => !ALLOWED_ELEMENT_KEYS.has(k));
    if (badKeys.length) errors.push(`"${key}": unsupported fields ${badKeys.join(", ")}`);

    const type = el.type as string;
    const def = (defs as Record<string, { props: z.ZodObject }>)[type];
    if (!def) {
      errors.push(`"${key}": unknown component "${String(type)}"`);
      return;
    }
    if (type === "Specimen" && key !== rootKey) errors.push(`"${key}": Specimen must only be the root`);
    if (key === rootKey && type !== "Specimen") errors.push("root must be a Specimen");

    const props = (el.props ?? {}) as Record<string, unknown>;
    const known = new Set(Object.keys(def.props.shape));
    const unknownProps = Object.keys(props).filter((p) => !known.has(p));
    if (unknownProps.length) errors.push(`"${key}" (${type}): unknown props ${unknownProps.join(", ")}`);
    const parsed = def.props.safeParse(props);
    if (!parsed.success) {
      for (const issue of parsed.error.issues.slice(0, 3)) errors.push(`"${key}" (${type}).${issue.path.join(".")}: ${issue.message}`);
    }
    for (const s of collectStrings(props)) if (URL_RE.test(s)) errors.push(`"${key}": URLs are not allowed`);

    const children = el.children ?? [];
    if (!Array.isArray(children) || children.some((c) => typeof c !== "string")) {
      errors.push(`"${key}": children must be an array of keys`);
      return;
    }
    out[key] = { type, props: parsed.success ? (parsed.data as Record<string, unknown>) : props, children: children as string[] };
    const next = new Set(path).add(key);
    for (const c of children as string[]) visit(c, depth + 1, next);
  };
  visit(rootKey, 1, new Set());

  const count = Object.keys(out).length;
  if (count > MAX_ELEMENTS) errors.push(`too many elements: ${count} > ${MAX_ELEMENTS}`);
  if (maxDepth > MAX_DEPTH) errors.push(`too deep: ${maxDepth} > ${MAX_DEPTH}`);
  if (count < 2) errors.push("specimen is empty");

  if (errors.length) return { ok: false, errors };
  const clean: Spec = { root: rootKey, elements: out };
  // The interaction script is a bonus: bad steps are dropped, never fatal.
  const { steps, dropped } = sanitizeScript(raw.script, clean);
  const spec = (steps.length ? { ...clean, script: steps } : clean) as Spec;
  return { ok: true, spec, styleLabel, elementCount: count, script: steps, scriptDropped: dropped };
}
