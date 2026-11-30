"use client";

import type { AgentComponent } from "@ui-sdk/react/agent";
import { createHistory } from "@ui-sdk/react/history";
import { useCallback, useEffect, useRef, useState } from "react";

import { getAgent } from "@/lib/agent/bridge";
import { planTests, type TestIO, type TestStatus } from "@/lib/agent/ui-tests";

import { flash } from "./agent-highlight";

export interface UiTestRow {
  id: string;
  title: string;
  status: TestStatus | "running";
  detail?: string;
}

export interface UiTestState {
  /** Block whose results are shown (running or finished). */
  blockId: number | null;
  running: boolean;
  rows: UiTestRow[];
  /** Title of the test in progress, for the header pill. */
  current: string | null;
  index: number;
  count: number;
  stopped: boolean;
}

const IDLE: UiTestState = { blockId: null, running: false, rows: [], current: null, index: 0, count: 0, stopped: false };
const GAP_MS = 650;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/**
 * "Test UI": the UI SDK agent bridge tests one specimen in this viewer's
 * browser. The card is put in agent focus (every other card is
 * data-agent-hidden), the plan comes from `snapshot()`, each test runs through
 * `act`, and `createHistory(...).undoSource("agent")` puts the block back.
 * Local only: nothing is sent to the server or other viewers.
 */
export function useUiTest() {
  const [state, setState] = useState<UiTestState>(IDLE);
  const cancel = useRef<(() => void) | null>(null);

  const start = useCallback(async (blockId: number) => {
    if (cancel.current) return;
    let cancelled = false;
    cancel.current = () => (cancelled = true);
    setState({ ...IDLE, blockId, running: true, current: "reading the block…" });

    // Let React move agent focus to this card and show its preview.
    await nextFrame();
    await nextFrame();
    await sleep(150);
    const card = document.querySelector<HTMLElement>(`article[data-block-id="${blockId}"]`);
    const specimen = card?.querySelector<HTMLElement>(".specimen") ?? null;
    const agent = getAgent();
    const history = createHistory(agent, { within: () => specimen });
    const interrupt = () => (cancelled = true);
    specimen?.addEventListener("pointerdown", interrupt, { capture: true });
    specimen?.addEventListener("keydown", interrupt, { capture: true });

    let restored = false;
    const io: TestIO = {
      async act(steps) {
        const r = await agent.act({ steps });
        return { ok: r.ok, error: r.error };
      },
      read: (ref) => agent.snapshot().find((c) => c.ref === ref),
      async items(ref) {
        const found = await agent.query({ within: ref });
        const listed = "error" in found ? [] : (found[0]?.items ?? []);
        if (listed.length) return listed;
        // Some lists render their choices only while open: peek, then close again.
        const c = agent.snapshot().find((x) => x.ref === ref);
        if (!c?.actions.includes("setOpen")) return [];
        await agent.act({ steps: [{ ref, action: "setOpen", args: [true] }] });
        await nextFrame();
        const peeked = await agent.query({ within: ref });
        const opened = agent.snapshot().find((x) => x.ref === ref)?.items ?? [];
        await agent.act({ steps: [{ ref, action: "setOpen", args: [false] }] });
        return "error" in peeked || !peeked[0]?.items?.length ? opened : peeked[0].items;
      },
      async restore() {
        restored = true;
        return history.undoSource("agent");
      },
    };

    const snapshot: AgentComponent[] = specimen ? agent.snapshot() : [];
    const tests = planTests(snapshot);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setState((s) => ({ ...s, count: tests.length }));

    try {
      for (const [i, test] of tests.entries()) {
        const last = i === tests.length - 1;
        // Stopping skips to the last test, which restores the block.
        if (cancelled && !last) continue;
        setState((s) => ({ ...s, current: test.title, index: i + 1, rows: [...s.rows, { id: test.id, title: test.title, status: "running" }] }));
        if (test.label) flash(specimen, test.label);
        let outcome;
        try {
          outcome = await test.run(io);
        } catch (err) {
          outcome = { status: "fail" as const, detail: `the test crashed: ${String((err as Error)?.message ?? err)}` };
        }
        setState((s) => ({ ...s, rows: s.rows.map((r) => (r.id === test.id ? { ...r, status: outcome.status, detail: outcome.detail } : r)) }));
        if (!last && !cancelled) await sleep(reduced ? 0 : GAP_MS);
      }
    } finally {
      if (!restored) await history.undoSource("agent").catch(() => []);
      history.destroy();
      specimen?.removeEventListener("pointerdown", interrupt, { capture: true });
      specimen?.removeEventListener("keydown", interrupt, { capture: true });
      cancel.current = null;
      setState((s) => ({ ...s, running: false, current: null, stopped: cancelled }));
    }
  }, []);

  const stop = useCallback(() => cancel.current?.(), []);
  const dismiss = useCallback(() => setState((s) => (s.running ? s : IDLE)), []);

  useEffect(() => () => cancel.current?.(), []);

  return { state, start, stop, dismiss };
}
