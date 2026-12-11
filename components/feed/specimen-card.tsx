"use client";

import type { Spec } from "@json-render/core";
import { Button } from "@ui-sdk/react/button";
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { toast } from "@ui-sdk/react/toast";
import { FlaskConical, Square } from "lucide-react";
import { useState } from "react";

import { SpecView } from "@/components/specimen/spec-view";
import { copyPromptFor, uiSdkComponentsIn, uiSdkDocsUrl } from "@/lib/catalog/ui-sdk-map";

import { CodePanel } from "./code-panel";
import { CopyButton } from "./copy-button";
import { CardPeople, CursorLayer } from "./presence/presence";
import { TestPanel } from "./test-panel";
import type { UiTestState } from "./use-ui-test";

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
  /** "Test UI": this card's test run (when it's the one shown) and its controls. */
  test?: {
    state: UiTestState | null;
    /** Another Test UI run is using the agent right now. */
    busy: boolean;
    onStart: () => void;
    onStop: () => void;
    onDismiss: () => void;
  };
}

/** Feed chrome around one specimen. */
export function SpecimenCard({ id, component, styleLabel, spec, building, prompt, model, buildMs, agentHidden, agent, test }: SpecimenCardProps) {
  const used = uiSdkComponentsIn(spec);
  const [view, setView] = useState<"preview" | "code">("preview");
  const testing = !!test?.state?.running;
  // The agent tests the live preview, so a run shows it.
  const showCode = view === "code" && !testing && !building && !!spec;
  return (
    <article
      className="feed-card"
      data-building={building ? "" : undefined}
      data-agent-hidden={agentHidden ? "" : undefined}
      data-agent-playing={agent || testing ? "" : undefined}
      aria-label={`${component} in ${styleLabel}`}
      data-block-id={id}
    >
      {/* Chrome controls are UI SDK components too; keep them out of the AI's interaction scripts. */}
      <header className="feed-card-head" data-agent-hidden="">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-mono text-xs text-muted-foreground">#{id}</span>
          <h2 className="truncate text-sm font-semibold capitalize">{component.replace(/-/g, " ")}</h2>
          <span className="truncate text-sm text-muted-foreground">· {styleLabel}</span>
          <CardPeople blockId={id} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {testing && test?.state && (
            <span className="feed-agent" role="status" aria-live="polite">
              <span aria-hidden="true">✦</span> AI is testing{test.state.current ? ` — ${test.state.current}` : ""}
              {test.state.count > 0 && test.state.index > 0 && <span className="feed-agent-step"> · {test.state.index}/{test.state.count}</span>}
            </span>
          )}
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
              {spec && test && (
                <Button
                  className="feed-copy feed-test-btn"
                  data-running={testing ? "" : undefined}
                  disabled={!testing && test.busy}
                  onClick={() => {
                    if (testing) return test.onStop();
                    setView("preview");
                    test.onStart();
                  }}
                  aria-label={testing ? `Stop testing #${id}` : `Test UI of #${id}`}
                >
                  {testing ? <Square className="size-3.5" aria-hidden="true" /> : <FlaskConical className="size-3.5" aria-hidden="true" />}
                  <span>{testing ? "Stop" : "Test UI"}</span>
                </Button>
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
        <SpecView spec={spec} loading={building} blockId={id} />
      </div>
      {test?.state && <TestPanel test={test.state} onDismiss={test.onDismiss} />}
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
        {model && <span>· {model.startsWith("archive:") ? `from the archive · ${model.slice("archive:".length)}` : model}</span>}
      </footer>
      <CursorLayer blockId={id} />
    </article>
  );
}
