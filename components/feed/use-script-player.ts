"use client";

import { useEffect, useRef, useState } from "react";

import { getAgent } from "@/lib/agent/bridge";
import type { ScriptStep } from "@/lib/agent/script";

import { flash } from "./agent-highlight";

export interface PlayerState {
  /** Block whose script is playing (others are hidden from the bridge). */
  playingId: number | null;
  /** Human-readable description of the last applied step. */
  caption: string | null;
  stepIndex: number;
  stepCount: number;
}

const START_DELAY_MS = 1200;
const STEP_GAP_MS = 900;

const fmt = (v: unknown): string =>
  Array.isArray(v) ? v.map(fmt).join(", ") : typeof v === "boolean" ? (v ? "on" : "off") : v == null ? "—" : String(v);

/**
 * Plays a freshly finished specimen's interaction script through UI SDK's
 * agent bridge (`agent.act`), one step at a time. `armed` is the id of a
 * block this viewer just watched finish; viewer interaction cancels it.
 */
export function useScriptPlayer(armed: { id: number; script: ScriptStep[] } | null) {
  const [state, setState] = useState<PlayerState>({ playingId: null, caption: null, stepIndex: 0, stepCount: 0 });
  const cancelled = useRef(false);

  useEffect(() => {
    if (!armed || armed.script.length === 0) return;
    cancelled.current = false;
    let stop = false;
    const card = () => document.querySelector<HTMLElement>(`article[data-block-id="${armed.id}"]`);
    const interrupt = () => (cancelled.current = true);
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    (async () => {
      setState({ playingId: armed.id, caption: "getting ready…", stepIndex: 0, stepCount: armed.script.length });
      await sleep(START_DELAY_MS);
      const el = card();
      el?.addEventListener("pointerdown", interrupt, { capture: true });
      el?.addEventListener("keydown", interrupt, { capture: true });
      const agent = getAgent();
      for (const [i, step] of armed.script.entries()) {
        if (stop || cancelled.current) break;
        const res = await agent.act({ steps: [{ ref: step.ref, action: step.action, args: step.args ?? [] }] });
        const change = res.ok ? res.steps[0]?.changes?.at(-1) : undefined;
        const caption = res.ok
          ? change
            ? `${change.label ?? step.ref} → ${fmt(change.value)}`
            : `${step.action} ${step.ref}`
          : `skipped: ${step.ref}`;
        if (res.ok) flash(card(), change?.label ?? step.ref);
        if (!stop) setState((s) => ({ ...s, caption, stepIndex: i + 1 }));
        await sleep(STEP_GAP_MS);
      }
      el?.removeEventListener("pointerdown", interrupt, { capture: true });
      el?.removeEventListener("keydown", interrupt, { capture: true });
      await sleep(cancelled.current ? 0 : 1200);
      if (!stop) setState({ playingId: null, caption: null, stepIndex: 0, stepCount: 0 });
    })();
    return () => {
      stop = true;
    };
  }, [armed]);

  return state;
}
