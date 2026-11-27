"use client";

import { Button } from "@ui-sdk/react/button";
import { Check, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";

/** Copy text, falling back to a hidden textarea when the Clipboard API refuses. */
export async function copyText(text: string): Promise<boolean> {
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

/** A UI SDK button that copies text and confirms with a check mark + "Text copied". */
export function CopyButton({ getText, label, ariaLabel, onCopied }: { getText: () => string | Promise<string>; label: string; ariaLabel?: string; onCopied?: () => void }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(t);
  }, [state]);
  const copy = async () => {
    const ok = await copyText(await getText());
    setState(ok ? "copied" : "failed");
    if (ok) onCopied?.();
  };
  return (
    <Button onClick={copy} className="feed-copy" data-copied={state === "idle" ? undefined : state} aria-label={ariaLabel ? `${label} (${ariaLabel})` : undefined}>
      {state === "copied" ? <Check className="size-3.5" aria-hidden="true" /> : state === "failed" ? <X className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? "Text copied" : state === "failed" ? "Copy failed" : label}</span>
    </Button>
  );
}
