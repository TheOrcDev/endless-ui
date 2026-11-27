"use client";

import type { Spec } from "@json-render/core";
import type { ComponentRegistry } from "@json-render/react";
import type { ReactNode } from "react";

const noop = () => {};
const handle = { emit: noop, shouldPreventDefault: false, bound: false };
const on = () => handle;

/**
 * Minimal spec renderer that works during SSR (json-render's Renderer only
 * renders on the client). Specimens are display-only trees — no json-render
 * state, actions or bindings — so walking the flat element map is enough.
 * Missing children (a partial, still-streaming spec) are skipped.
 */
export function SpecTree({ spec, registry, loading }: { spec: Spec; registry: ComponentRegistry; loading?: boolean }) {
  const seen = new Set<string>();
  const render = (key: string): ReactNode => {
    if (seen.has(key)) return null; // cycles / shared children never render twice
    seen.add(key);
    const el = spec.elements[key];
    if (!el) return null;
    const C = registry[el.type];
    if (!C) return null;
    const children = (el.children ?? []).map(render);
    return (
      <C key={key} element={el} emit={noop} on={on} loading={loading}>
        {children.length ? children : undefined}
      </C>
    );
  };
  return <>{render(spec.root)}</>;
}
