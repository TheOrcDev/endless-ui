"use client";

import type { Spec } from "@json-render/core";
import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Check, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";

import { SpecView } from "@/components/specimen/spec-view";
import { copyPromptFor, uiSdkComponentsIn, uiSdkDocsUrl } from "@/lib/catalog/ui-sdk-map";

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
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (copied === "idle") return;
    const t = window.setTimeout(() => setCopied("idle"), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = async () => {
    if (!prompt) return;
    const ok = await copyText(copyPromptFor(prompt, spec));
    setCopied(ok ? "copied" : "failed");
    if (ok) toast.success("Prompt copied", { description: "Paste it into your agent to rebuild this with ui-sdk." });
  };
  return (
    <article
      className="feed-card"
      data-building={building ? "" : undefined}
      data-agent-hidden={agentHidden ? "" : undefined}
      data-agent-playing={agent ? "" : undefined}
      aria-label={`${component} in ${styleLabel}`}
      data-block-id={id}
    >
      <header className="feed-card-head">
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
            prompt && (
              <Button onClick={copy} className="feed-copy" data-copied={copied === "idle" ? undefined : copied} aria-label={`Copy prompt (#${id})`}>
                {copied === "copied" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : copied === "failed" ? (
                  <X className="size-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                <span aria-live="polite">{copied === "copied" ? "Text copied" : copied === "failed" ? "Copy failed" : "Copy prompt"}</span>
              </Button>
            )
          )}
        </div>
      </header>
      <SpecView spec={spec} loading={building} />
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

/** Copy text, falling back to a hidden textarea when the Clipboard API refuses. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(ta);
    ta.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      ta.remove();
    }
  }
}
