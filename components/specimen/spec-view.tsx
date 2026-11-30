"use client";

import type { Spec } from "@json-render/core";

import { registry } from "@/lib/catalog/registry";
import { BlockContext } from "@/lib/state/client";

import { SpecimenBoundary } from "./specimen-boundary";
import { SpecTree } from "./spec-tree";

/**
 * Render one specimen spec (server and client), isolated behind an error
 * boundary. With `blockId`, a finished specimen's controls share their state
 * with everyone (see lib/state/client.tsx).
 */
export function SpecView({ spec, loading, blockId }: { spec: Spec | null; loading?: boolean; blockId?: number }) {
  if (!spec || !spec.root || !spec.elements?.[spec.root]) return <div className="specimen-placeholder" data-building={loading ? "" : undefined} aria-hidden />;
  return (
    // A partial spec may reference children that haven't streamed yet; the
    // tree skips them, and the boundary catches anything half-formed.
    <SpecimenBoundary resetKey={spec}>
      <BlockContext.Provider value={blockId ? { id: blockId, live: !loading } : null}>
        <SpecTree spec={spec} registry={registry} loading={loading} />
      </BlockContext.Provider>
    </SpecimenBoundary>
  );
}
