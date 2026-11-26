import type { Spec } from "@json-render/core";

export interface Node {
  type: string;
  props: Record<string, unknown>;
  children: Node[];
}

/** Hyperscript-style helper for writing specs by hand. */
export const h = (type: string, props: Record<string, unknown> = {}, ...children: Node[]): Node => ({ type, props, children });

/** Flatten a node tree into a json-render spec with readable keys. */
export function toSpec(root: Node): Spec {
  const elements: Spec["elements"] = {};
  const counts = new Map<string, number>();
  const walk = (node: Node): string => {
    const base = node.type.toLowerCase();
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    const key = n === 0 ? base : `${base}-${n}`;
    elements[key] = { type: node.type, props: node.props, children: [] };
    elements[key].children = node.children.map(walk);
    return key;
  };
  return { root: walk(root), elements };
}

/** Attach an interaction script (played through UI SDK's agent bridge). */
export function withScript(spec: Spec, script: { ref: string; action: string; args?: unknown[] }[]): Spec {
  return { ...spec, script } as Spec;
}
