"use client";

import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { useSyncExternalStore } from "react";

import { registry } from "@/lib/catalog/registry";

import { SpecimenBoundary } from "./specimen-boundary";

const noop = () => () => {};
/** json-render renders nothing during SSR, so specimens mount client-only. */
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/** Render one specimen spec, isolated behind an error boundary. */
export function SpecView({ spec, loading }: { spec: Spec | null; loading?: boolean }) {
  const mounted = useMounted();
  if (!mounted || !spec) return <div className="specimen-placeholder" data-building={loading ? "" : undefined} aria-hidden />;
  return (
    // A partial spec may reference children that haven't streamed yet; the
    // renderer skips them, and the boundary catches anything half-formed.
    <SpecimenBoundary resetKey={spec}>
      <JSONUIProvider registry={registry}>
        <Renderer spec={spec} registry={registry} loading={loading} />
      </JSONUIProvider>
    </SpecimenBoundary>
  );
}
