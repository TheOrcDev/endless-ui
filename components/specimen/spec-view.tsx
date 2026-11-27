"use client";

import type { Spec } from "@json-render/core";

import { registry } from "@/lib/catalog/registry";

import { SpecimenBoundary } from "./specimen-boundary";
import { SpecTree } from "./spec-tree";

/** Render one specimen spec (server and client), isolated behind an error boundary. */
export function SpecView({ spec, loading }: { spec: Spec | null; loading?: boolean }) {
  if (!spec || !spec.root || !spec.elements?.[spec.root]) return <div className="specimen-placeholder" data-building={loading ? "" : undefined} aria-hidden />;
  return (
    // A partial spec may reference children that haven't streamed yet; the
    // tree skips them, and the boundary catches anything half-formed.
    <SpecimenBoundary resetKey={spec}>
      <SpecTree spec={spec} registry={registry} loading={loading} />
    </SpecimenBoundary>
  );
}
