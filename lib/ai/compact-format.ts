import type { Spec } from "@json-render/core";

/*
 * Compact output format (GENERATION_FORMAT=compact): one JSON array per line
 * instead of a full JSON Patch, so the model spends fewer output tokens.
 *
 *   ["<key>","<Component>",{props},[<child keys>]]   an element; the first one is the root
 *   ["$script",[...steps]]                           the interaction script
 *   ["$meta",{"styleLabel":"..."}]                    an invented style's name
 *
 * The patch writer converts each line to the SpecStream patches the rest of
 * the pipeline (block_patches, Realtime, the browser) already understands.
 */

/** Serialize a spec in the compact format (for the prompt's example and tests). */
export function specToCompact(spec: Spec): string {
  const lines: string[] = [];
  const seen = new Set<string>();
  const visit = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    const el = spec.elements[key];
    if (!el) return;
    const children = el.children ?? [];
    lines.push(JSON.stringify(children.length ? [key, el.type, el.props ?? {}, children] : [key, el.type, el.props ?? {}]));
    for (const child of children) visit(child);
  };
  visit(spec.root);
  for (const key of Object.keys(spec.elements)) visit(key);
  const script = (spec as Spec & { script?: unknown }).script;
  if (Array.isArray(script) && script.length) lines.push(JSON.stringify(["$script", script]));
  return lines.join("\n") + "\n";
}

const KEY = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Turns compact lines into SpecStream patch lines. Stateful: the first
 * element becomes the root. Returns [] for anything that isn't a valid line.
 */
export function createCompactTranslator() {
  let root: string | null = null;
  return (raw: string): string[] => {
    const line = raw.trim();
    if (!line.startsWith("[")) return [];
    let v: unknown;
    try {
      v = JSON.parse(line);
    } catch {
      return [];
    }
    if (!Array.isArray(v) || typeof v[0] !== "string") return [];
    if (v[0] === "$script") return Array.isArray(v[1]) ? [JSON.stringify({ op: "add", path: "/script", value: v[1] })] : [];
    if (v[0] === "$meta") return isObject(v[1]) ? [JSON.stringify({ op: "add", path: "/meta", value: v[1] })] : [];
    const [key, type, props, children] = v as [string, unknown, unknown, unknown];
    if (!KEY.test(key) || typeof type !== "string" || (props !== undefined && !isObject(props))) return [];
    if (children !== undefined && !(Array.isArray(children) && children.every((c) => typeof c === "string"))) return [];
    const out: string[] = [];
    if (root === null) {
      root = key;
      out.push(JSON.stringify({ op: "add", path: "/root", value: key }));
    }
    out.push(JSON.stringify({ op: "add", path: `/elements/${key}`, value: { type, props: props ?? {}, children: (children as string[] | undefined) ?? [] } }));
    return out;
  };
}
