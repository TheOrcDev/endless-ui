import type { Spec } from "@json-render/core";

/** Serialize a spec as SpecStream JSONL: root first, then elements parent-before-child. */
export function specToJsonl(spec: Spec): string {
  const lines: string[] = [JSON.stringify({ op: "add", path: "/root", value: spec.root })];
  const seen = new Set<string>();
  const visit = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    const el = spec.elements[key];
    if (!el) return;
    lines.push(JSON.stringify({ op: "add", path: `/elements/${key}`, value: el }));
    for (const child of el.children ?? []) visit(child);
  };
  visit(spec.root);
  for (const key of Object.keys(spec.elements)) visit(key);
  return lines.join("\n") + "\n";
}
