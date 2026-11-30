"use client";

/**
 * Browser side of shared component state.
 *
 * Each control shows `local ?? preview ?? shared ?? its spec default`:
 * - shared: the row everyone sees (Neon Realtime live query Q3);
 * - local: this tab's own change, shown at once while its write is in
 *   flight, or a change the agent bridge made here (AI script, Test UI);
 * - preview: someone else's mid-drag value from the presence socket.
 *
 * A person's change (mouse, keyboard, touch, pen, screen reader) is written
 * to /api/state. Changes from the agent bridge or from code stay local —
 * except when this tab is a reporter for the AI's shared script run, which
 * posts what each step produced so later visitors see the same result.
 */
import { createContext, useCallback, useContext, useState, useSyncExternalStore } from "react";

import type { ScriptRun } from "./store";
import { stateId } from "./rules";

export interface StateRow {
  block_id: number;
  el_key: string;
  key: string;
  value: unknown;
  set_by: string;
}

export const SCRIPT_EL = "$script";
/** Sources UI SDK reports for a person's input (anything else is the agent or code). */
const PERSON_SOURCES = new Set(["mouse", "keyboard", "touch", "pen", "virtual"]);
/** Coalesce rapid changes: drags and typing settle for a moment, discrete clicks go almost at once. */
const WRITE_DEBOUNCE_MS = { continuous: 250, discrete: 40 };
/** Drop a local value whose shared row never showed up (write refused or lost). */
const LOCAL_TTL_MS = 4_000;
const PREVIEW_TTL_MS = 1_200;

interface Local {
  value: unknown;
  /** A write for it is queued or in flight. */
  pending: boolean;
  at: number;
}

type Listener = () => void;

export interface SharedStateOptions {
  viewerId: () => string;
  myPid: () => string | null;
  /** False when multiplayer is off: changes stay in this tab. */
  writes: boolean;
  /** Mid-drag values go to the presence socket (set by the presence layer). */
  sendDrag?: (blockId: number, el: string, key: string, value: number | string) => void;
  fetchImpl?: typeof fetch;
}

export class SharedStateStore {
  private rows = new Map<string, StateRow>();
  private local = new Map<string, Local>();
  private previews = new Map<string, { value: unknown; at: number }>();
  private runs = new Map<number, ScriptRun>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private listeners = new Map<string, Set<Listener>>();
  private runListeners = new Set<Listener>();
  private runsVersion = 0;

  constructor(private o: SharedStateOptions) {}

  setSendDrag(fn: SharedStateOptions["sendDrag"]) {
    this.o.sendDrag = fn;
  }

  // ---- reading --------------------------------------------------------------

  get(id: string): unknown {
    const l = this.local.get(id);
    if (l) return l.value;
    const p = this.previews.get(id);
    if (p && Date.now() - p.at < PREVIEW_TTL_MS) return p.value;
    return this.rows.get(id)?.value;
  }

  has(id: string) {
    return this.local.has(id) || this.previews.has(id) || this.rows.has(id);
  }

  run(blockId: number): ScriptRun | undefined {
    return this.runs.get(blockId);
  }

  subscribe(id: string, fn: Listener) {
    let set = this.listeners.get(id);
    if (!set) this.listeners.set(id, (set = new Set()));
    set.add(fn);
    return () => {
      set!.delete(fn);
      if (!set!.size) this.listeners.delete(id);
    };
  }

  subscribeRuns(fn: Listener) {
    this.runListeners.add(fn);
    return () => {
      this.runListeners.delete(fn);
    };
  }

  getRunsVersion = () => this.runsVersion;

  private emit(id: string) {
    this.listeners.get(id)?.forEach((fn) => fn());
  }

  // ---- shared rows from Realtime --------------------------------------------

  /** Replace the shared rows with the live query's latest result. */
  setRows(rows: readonly StateRow[]) {
    const next = new Map<string, StateRow>();
    const runs = new Map<number, ScriptRun>();
    for (const r of rows) {
      if (r.el_key === SCRIPT_EL) runs.set(r.block_id, r.value as ScriptRun);
      else next.set(stateId(r.block_id, r.el_key, r.key), r);
    }
    const changed = new Set<string>();
    for (const [id, r] of next) {
      const before = this.rows.get(id);
      if (!before || JSON.stringify(before.value) !== JSON.stringify(r.value)) changed.add(id);
    }
    for (const id of this.rows.keys()) if (!next.has(id)) changed.add(id);
    this.rows = next;
    for (const id of changed) {
      const l = this.local.get(id);
      // Someone (maybe us) set a new shared value: it replaces this tab's settled local value.
      if (l && !l.pending) this.local.delete(id);
      this.previews.delete(id);
      this.emit(id);
    }
    if (!sameRuns(this.runs, runs)) {
      this.runs = runs;
      this.runsVersion++;
      this.runListeners.forEach((fn) => fn());
    }
  }

  // ---- changes from this tab ------------------------------------------------

  /** A control in this tab changed. `source` is UI SDK's change source. */
  change(blockId: number, el: string, key: string, value: unknown, source: string | undefined, { preview = false } = {}) {
    const id = stateId(blockId, el, key);
    const person = source === undefined || PERSON_SOURCES.has(source);
    if (person && this.o.writes) {
      this.local.set(id, { value, pending: true, at: Date.now() });
      this.emit(id);
      if (preview && (typeof value === "number" || typeof value === "string")) this.o.sendDrag?.(blockId, el, key, value);
      // Numbers, dates and times can change many times in a row (drag, scrub, typing): let them settle.
      const continuous = preview || typeof value === "number" || (typeof value === "string" && /^\d/.test(value));
      this.queueWrite(id, blockId, el, key, false, continuous);
      return;
    }
    // The agent bridge or code: show it here only…
    this.local.set(id, { value, pending: false, at: Date.now() });
    this.emit(id);
    // …unless this tab reports the AI's shared script run for this block.
    const run = this.runs.get(blockId);
    const me = this.o.myPid();
    if (this.o.writes && source === "agent" && run && (run.status === "starting" || run.status === "playing") && me && run.rep.includes(me)) {
      this.queueWrite(id, blockId, el, key, true, false);
    }
  }

  /** Someone else's mid-drag value (presence socket). */
  setPreview(blockId: number, el: string, key: string, value: unknown) {
    const id = stateId(blockId, el, key);
    if (this.local.get(id)?.pending) return; // we're dragging it ourselves
    this.previews.set(id, { value, at: Date.now() });
    this.emit(id);
    const t = setTimeout(() => {
      const p = this.previews.get(id);
      if (p && Date.now() - p.at >= PREVIEW_TTL_MS) {
        this.previews.delete(id);
        this.emit(id);
      }
    }, PREVIEW_TTL_MS + 20);
    void t;
  }

  private queueWrite(id: string, blockId: number, el: string, key: string, script: boolean, continuous: boolean) {
    clearTimeout(this.timers.get(id));
    this.timers.set(
      id,
      setTimeout(() => {
        this.timers.delete(id);
        void this.flush(id, blockId, el, key, script);
      }, continuous ? WRITE_DEBOUNCE_MS.continuous : WRITE_DEBOUNCE_MS.discrete),
    );
  }

  private async flush(id: string, blockId: number, el: string, key: string, script: boolean) {
    const l = this.local.get(id);
    if (!l) return;
    const value = l.value;
    let ok = false;
    try {
      const res = await (this.o.fetchImpl ?? fetch)("/api/state", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewerId: this.o.viewerId(), blockId, el, key, value, ...(script ? { script: true } : {}) }),
      });
      ok = res.ok;
    } catch {
      ok = false;
    }
    const now = this.local.get(id);
    if (!now || now.value !== value || this.timers.has(id)) return; // a newer change is on its way
    if (!ok && !script) {
      // Refused (rate limit, block gone, invalid): fall back to what everyone sees.
      this.local.delete(id);
      this.emit(id);
      return;
    }
    now.pending = false;
    const row = this.rows.get(id);
    if (row && JSON.stringify(row.value) === JSON.stringify(value)) {
      this.local.delete(id);
      this.emit(id);
      return;
    }
    // Normally the row arrives within ~100–300 ms and clears this; don't hold it forever.
    setTimeout(() => {
      const still = this.local.get(id);
      if (still && !still.pending && still.value === value && Date.now() - still.at >= LOCAL_TTL_MS - 50) {
        this.local.delete(id);
        this.emit(id);
      }
    }, LOCAL_TTL_MS);
  }
}

function sameRuns(a: Map<number, ScriptRun>, b: Map<number, ScriptRun>) {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    const w = b.get(k);
    if (!w || w.status !== v.status || w.step !== v.step || w.n !== v.n) return false;
  }
  return true;
}

// ---- React bindings ---------------------------------------------------------

export const SharedStateContext = createContext<SharedStateStore | null>(null);

/** Which feed block a spec tree belongs to; `live` once it's finished (only then is state shared). */
export const BlockContext = createContext<{ id: number; live: boolean } | null>(null);

/** The json-render element key of the component being rendered (set by SpecTree). */
export const ElementKeyContext = createContext<string | null>(null);

export const useSharedStore = () => useContext(SharedStateContext);

const noopSubscribe = () => () => {};

/**
 * A control's value, shared with everyone when it's inside a finished feed
 * block; plain local state anywhere else (dev pages, a block still building).
 * Pass the returned pair as the UI SDK component's `value` + `onValueChange`
 * (or `checked`/`pressed`/`page`). `preview` also streams mid-drag values.
 */
export function useSharedState<T>(key: string, initial: T, opts: { preview?: boolean; normalize?: (v: unknown) => T } = {}) {
  const store = useContext(SharedStateContext);
  const block = useContext(BlockContext);
  const el = useContext(ElementKeyContext);
  const shared = !!(store && block?.live && el);
  const id = shared ? stateId(block!.id, el!, key) : "";
  const [own, setOwn] = useState<T>(initial);
  const subscribe = useCallback((fn: () => void) => (shared ? store!.subscribe(id, fn) : noopSubscribe()), [shared, store, id]);
  const snapshot = useCallback(() => (shared ? store!.get(id) : undefined), [shared, store, id]);
  const fromStore = useSyncExternalStore(subscribe, snapshot, () => undefined);
  const { normalize } = opts;
  const value = shared ? (fromStore === undefined ? initial : normalize ? normalize(fromStore) : (fromStore as T)) : own;
  const onChange = useCallback(
    (next: T, details?: { source?: string }) => {
      if (!shared) return setOwn(next);
      store!.change(block!.id, el!, key, next, details?.source, { preview: opts.preview });
    },
    [shared, store, block, el, key, opts.preview],
  );
  return [value, onChange] as const;
}
