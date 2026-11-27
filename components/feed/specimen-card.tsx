"use client";

import type { Spec } from "@json-render/core";
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { toast } from "@ui-sdk/react/toast";
import { useState } from "react";

import { SpecView } from "@/components/specimen/spec-view";
import { copyPromptFor, uiSdkComponentsIn, uiSdkDocsUrl } from "@/lib/catalog/ui-sdk-map";

import { CodePanel } from "./code-panel";
import { CopyButton } from "./copy-button";

export interface SpecimenCardProps {
  id: number;
  component: string;
  styleLabel: string;
  spec: Spec | null;
  building?: boolean;
  prompt?: string | null;
  model?: string | null;
  buildMs?: number | null;
  /** Hide this card's components from the UI SDK agent bridge. */
  agentHidden?: boolean;
  /** Present while the AI is operating this specimen. */
  agent?: { caption: string | null; stepIndex: number; stepCount: number } | null;
}

/** Feed chrome around one specimen. */
export function SpecimenCard({ id, component, styleLabel, spec, building, prompt, model, buildMs, agentHidden, agent }: SpecimenCardProps) {
  const used = uiSdkComponentsIn(spec);
  const [view, setView] = useState<"preview" | "code">("preview");
  const showCode = view === "code" && !building && !!spec;
  return (
    <article
      className="feed-card"
      data-building={building ? "" : undefined}
      data-agent-hidden={agentHidden ? "" : undefined}
      data-agent-playing={agent ? "" : undefined}
      aria-label={`${component} in ${styleLabel}`}
      data-block-id={id}
    >
      {/* Chrome controls are UI SDK components too; keep them out of the AI's interaction scripts. */}
      <header className="feed-card-head" data-agent-hidden="">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-mono text-xs text-muted-foreground">#{id}</span>
          <h2 className="truncate text-sm font-semibold capitalize">{component.replace(/-/g, " ")}</h2>
          <span className="truncate text-sm text-muted-foreground">· {styleLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {agent && (
            <span className="feed-agent" role="status" aria-live="polite">
              <span aria-hidden="true">✦</span> AI is trying it{agent.caption ? ` — ${agent.caption}` : ""}
              {agent.stepCount > 0 && agent.stepIndex > 0 && <span className="feed-agent-step"> · {agent.stepIndex}/{agent.stepCount}</span>}
            </span>
          )}
          {building ? (
            <span className="feed-building">building…</span>
          ) : (
            <>
              {spec && (
                <SegmentedControl aria-label={`View for #${id}`} value={view} onValueChange={(v) => v && setView(v as "preview" | "code")} className="feed-view">
                  <SegmentedControlIndicator className="feed-view-indicator" />
                  <SegmentedControlItem value="preview" className="feed-view-item">
                    Preview
                  </SegmentedControlItem>
                  <SegmentedControlItem value="code" className="feed-view-item">
                    Code
                  </SegmentedControlItem>
                </SegmentedControl>
              )}
              {prompt && (
                <CopyButton
                  label="Copy prompt"
                  ariaLabel={`#${id}`}
                  getText={() => copyPromptFor(prompt, spec)}
                  onCopied={() => toast.success("Prompt copied", { description: "Paste it into your agent to rebuild this with ui-sdk." })}
                />
              )}
            </>
          )}
        </div>
      </header>
      {/* Preview stays mounted while the code is shown, so its interactive state survives a switch. */}
      <div hidden={showCode}>
        <SpecView spec={spec} loading={building} />
      </div>
      {showCode && (
        <div data-agent-hidden="">
          <CodePanel spec={spec!} component={component} styleLabel={styleLabel} />
        </div>
      )}
      <footer className="feed-card-foot">
        {used.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground/80">Built with ui-sdk</span>
            {used.map((c) => (
              <a key={c.slug} href={uiSdkDocsUrl(c.slug)} target="_blank" rel="noreferrer" className="feed-chip">
                {c.name}
              </a>
            ))}
          </span>
        )}
        {!building && buildMs != null && <span>built in {(buildMs / 1000).toFixed(1)} s</span>}
        {model && <span>· {model}</span>}
      </footer>
    </article>
  );
}
