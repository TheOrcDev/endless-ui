"use client";

import type { Spec } from "@json-render/core";
import type { ReactNode } from "react";

import { SpecView } from "@/components/specimen/spec-view";

export interface SpecimenCardProps {
  id: number;
  component: string;
  styleLabel: string;
  spec: Spec | null;
  building?: boolean;
  meta?: ReactNode;
  actions?: ReactNode;
}

/** Feed chrome around one specimen. */
export function SpecimenCard({ id, component, styleLabel, spec, building, meta, actions }: SpecimenCardProps) {
  return (
    <article className="feed-card" data-building={building ? "" : undefined} aria-label={`${component} in ${styleLabel}`} data-block-id={id}>
      <header className="feed-card-head">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-mono text-xs text-muted-foreground">#{id}</span>
          <h2 className="truncate text-sm font-semibold capitalize">{component.replace(/-/g, " ")}</h2>
          <span className="truncate text-sm text-muted-foreground">· {styleLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </header>
      <SpecView spec={spec} loading={building} />
      {meta && <footer className="feed-card-foot">{meta}</footer>}
    </article>
  );
}
