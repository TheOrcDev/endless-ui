"use client";

import { useEffect, useRef, useState } from "react";

import { getAgent } from "@/lib/agent/bridge";
import type { ScriptStep } from "@/lib/agent/script";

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

/** Scroll a tall specimen's own stage (never the page) so the element the AI is using is visible. */
function revealInStage(target: HTMLElement) {
  const stage = target.closest<HTMLElement>(".specimen-stage");
  if (!stage || stage.scrollHeight <= stage.clientHeight) return;
  const t = target.getBoundingClientRect();
  const st = stage.getBoundingClientRect();
  if (t.top >= st.top && t.bottom <= st.bottom) return;
  const top = stage.scrollTop + (t.top - st.top) - (stage.clientHeight - Math.min(t.height, stage.clientHeight)) / 2;
  stage.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** Briefly mark the element the bridge just changed (best effort, by accessible name). */
function flash(card: HTMLElement | null, label: string | undefined) {
  if (!card || !label) return;
  const want = label.trim().toLowerCase();
  const byAria = [...card.querySelectorAll<HTMLElement>("[aria-label]")].find((e) => e.getAttribute("aria-label")?.trim().toLowerCase() === want);
  const byText = [...card.querySelectorAll<HTMLElement>("label, [data-slot$='label'], [data-slot='tabs-tab'], [data-slot='accordion-trigger'], span")].find(
    (e) => e.textContent?.trim().toLowerCase() === want,
  );
  const target = (byAria ?? byText)?.closest<HTMLElement>(".sp-choice, [data-slot='field'], [data-slot]") ?? byAria ?? byText;
  if (!target) return;
  revealInStage(target);
  target.classList.remove("agent-touch");
  void target.offsetWidth; // restart the animation
  target.classList.add("agent-touch");
  window.setTimeout(() => target.classList.remove("agent-touch"), 1100);
}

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
