"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { getAgent } from "@/lib/agent/bridge";
import type { ScriptStep } from "@/lib/agent/script";
import type { SharedStateStore } from "@/lib/state/client";

import { flash } from "./agent-highlight";

export interface PlayerState {
  /** Block whose script is playing (others are hidden from the bridge). */
  playingId: number | null;
  /** Human-readable description of the last applied step. */
  caption: string | null;
  stepIndex: number;
  stepCount: number;
}

const IDLE: PlayerState = { playingId: null, caption: null, stepIndex: 0, stepCount: 0 };

const fmt = (v: unknown): string =>
  Array.isArray(v) ? v.map(fmt).join(", ") : typeof v === "boolean" ? (v ? "on" : "off") : v == null ? "—" : String(v);

/**
 * Plays the AI's interaction script in step with everyone else. The server
 * owns the clock (the block's shared `$script` run, via Neon Realtime); when
 * it moves to step i, this tab performs step i through UI SDK's agent bridge
 * (`agent.act`). Interacting with the card stops it here at once, and the
 * person's change (a shared write) stops it for everyone.
 *
 * `blocks` are the finished blocks on the page, newest last; `paused` is true
 * while this tab's own Test UI run owns the agent.
 */
export function useScriptPlayer(store: SharedStateStore | null, blocks: { id: number; script: ScriptStep[] }[], paused: boolean) {
  const [state, setState] = useState<PlayerState>(IDLE);
  useSyncExternalStore(
    (fn) => store?.subscribeRuns(fn) ?? (() => {}),
    () => store?.getRunsVersion() ?? 0,
    () => 0,
  );

  // The newest block with a run in progress (or just finished, to clear the badge).
  let target: { id: number; script: ScriptStep[]; status: string; step: number } | null = null;
  for (let i = blocks.length - 1; i >= 0 && store; i--) {
    const run = store.run(blocks[i].id);
    if (run && blocks[i].script.length) {
      target = { id: blocks[i].id, script: blocks[i].script, status: run.status, step: run.step };
      break;
    }
  }

  const applied = useRef(new Map<number, Set<number>>());
  const interrupted = useRef(new Set<number>());
  const queue = useRef(Promise.resolve());

  const id = target?.id ?? null;
  const status = target?.status ?? null;
  const step = target?.step ?? -1;
  const script = target?.script ?? null;

  // A person interacting with the playing card stops the script in this tab immediately.
  useEffect(() => {
    if (id == null || (status !== "starting" && status !== "playing")) return;
    const card = document.querySelector<HTMLElement>(`article[data-block-id="${id}"]`);
    const stop = (e: Event) => {
      // Only real input (synthetic agent events aren't trusted).
      if (e.isTrusted) interrupted.current.add(id);
    };
    card?.addEventListener("pointerdown", stop, { capture: true });
    card?.addEventListener("keydown", stop, { capture: true });
    return () => {
      card?.removeEventListener("pointerdown", stop, { capture: true });
      card?.removeEventListener("keydown", stop, { capture: true });
    };
  }, [id, status]);

  useEffect(() => {
    if (id == null || !script) return;
    const card = () => document.querySelector<HTMLElement>(`article[data-block-id="${id}"]`);
    if (status === "starting") {
      if (!paused && !interrupted.current.has(id)) setState({ playingId: id, caption: "getting ready…", stepIndex: 0, stepCount: script.length });
      return;
    }
    if (status === "playing") {
      if (paused || interrupted.current.has(id)) {
        setState((s) => (s.playingId === id ? IDLE : s));
        return;
      }
      const done = applied.current.get(id) ?? new Set<number>();
      applied.current.set(id, done);
      if (done.has(step) || step < 0 || step >= script.length) return;
      done.add(step);
      const s = script[step];
      // Steps are queued so a slow act() never overlaps the next one.
      queue.current = queue.current.then(async () => {
        if (interrupted.current.has(id)) return;
        const res = await getAgent().act({ steps: [{ ref: s.ref, action: s.action, args: s.args ?? [] }] });
        const change = res.ok ? res.steps[0]?.changes?.at(-1) : undefined;
        const caption = res.ok ? (change ? `${change.label ?? s.ref} → ${fmt(change.value)}` : `${s.action} ${s.ref}`) : `skipped: ${s.ref}`;
        if (res.ok) flash(card(), change?.label ?? s.ref);
        setState({ playingId: id, caption, stepIndex: step + 1, stepCount: script.length });
      });
      return;
    }
    // done or cancelled: let the last caption linger briefly, then clear.
    const t = setTimeout(() => setState((st) => (st.playingId === id ? IDLE : st)), status === "done" ? 1_200 : 0);
    return () => clearTimeout(t);
  }, [id, status, step, script, paused]);

  return state;
}
