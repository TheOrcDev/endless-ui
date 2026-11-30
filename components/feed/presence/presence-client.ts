"use client";

import { type ClientMsg, type CursorTuple, parseServerMsg } from "@/lib/presence/protocol";

export type PresenceStatus = "idle" | "connecting" | "open" | "down";

export interface RemoteCursor {
  b: number;
  /** Card-relative fallback position (basis points). */
  x: number;
  y: number;
  /** Element anchor (lib/presence/anchor.ts): lands on the same control on every screen. */
  a?: string;
  /** When this cursor last moved (ms). */
  at: number;
}

type Fn = () => void;

const ROTATE_CODE = 4000;
const MAX_BACKOFF_MS = 30_000;
/** Give up (no cursors) after this many failed connects in a row without ever opening. */
const MAX_FAILS = 6;
const SEND_EVERY_MS = 66; // ~15 Hz
const DRAG_EVERY_MS = 66;

/**
 * The presence socket and the remote cursors it reports. Reconnects with
 * backoff (immediately on the server's "rotate" close), re-sends what this
 * tab can see on every connect, and throttles outgoing moves to ~15 Hz.
 */
export class PresenceClient {
  status: PresenceStatus = "idle";
  me: string | null = null;
  roster: { n: number; ids: string[] } = { n: 0, ids: [] };
  readonly cursors = new Map<string, RemoteCursor>();

  private ws: WebSocket | null = null;
  private url = "";
  private fails = 0;
  private opened = false;
  private stopped = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private interest: number[] = [];
  private pendingMove: ClientMsg | null = null;
  private lastSent = "";
  private lastSentAt = 0;
  private moveTimer: ReturnType<typeof setTimeout> | null = null;
  private dragAt = new Map<string, number>();

  private listeners = new Set<Fn>();
  private blockListeners = new Map<number, Set<Fn>>();
  private downListeners = new Map<number, Set<(t: CursorTuple) => void>>();
  /** Someone else's mid-drag value (wired to the shared-state store). */
  private onDrag: ((blockId: number, el: string, key: string, value: number | string) => void) | null = null;

  setDragHandler(fn: ((blockId: number, el: string, key: string, value: number | string) => void) | null) {
    this.onDrag = fn;
  }

  constructor(private readonly WS: typeof WebSocket = WebSocket) {}

  // ---- connection -------------------------------------------------------------

  connect(url: string) {
    this.url = url;
    this.stopped = false;
    this.open();
  }

  close() {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
    this.ws?.close(1000);
    this.ws = null;
  }

  private open() {
    if (this.stopped) return;
    this.setStatus("connecting");
    let ws: WebSocket;
    try {
      ws = new this.WS(this.url);
    } catch {
      return this.scheduleRetry(false);
    }
    this.ws = ws;
    ws.onopen = () => {
      this.fails = 0;
      this.opened = true;
      this.setStatus("open");
      this.raw({ t: "v", ids: this.interest });
      if (this.pendingMove) this.flushMove(true);
    };
    ws.onmessage = (e) => this.onMessage(typeof e.data === "string" ? e.data : "");
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.scheduleRetry(e.code === ROTATE_CODE);
    };
    ws.onerror = () => {
      // onclose follows and handles the retry
    };
  }

  private scheduleRetry(rotate: boolean) {
    if (this.stopped) return;
    if (!rotate) this.fails++;
    if (!this.opened && this.fails >= MAX_FAILS) {
      this.setStatus("down");
      this.clearCursors();
      return;
    }
    this.setStatus("connecting");
    const base = rotate ? 0 : Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(this.fails - 1, 5));
    this.retry = setTimeout(() => this.open(), base + Math.random() * (rotate ? 250 : 1000));
  }

  private setStatus(s: PresenceStatus) {
    if (this.status === s) return;
    this.status = s;
    this.notify();
  }

  // ---- inbound ------------------------------------------------------------------

  private onMessage(raw: string) {
    const m = parseServerMsg(raw);
    if (!m) return;
    if (m.t === "hi") {
      this.me = m.id;
      this.notify();
      return;
    }
    if (m.t === "r") {
      this.roster = { n: m.n, ids: m.ids };
      this.notify();
      return;
    }
    const now = Date.now();
    const touched = new Set<number>();
    for (const [pid, b, x, y, a] of m.c ?? []) {
      if (pid === this.me) continue;
      const before = this.cursors.get(pid);
      if (b === 0) {
        if (before) {
          this.cursors.delete(pid);
          touched.add(before.b);
        }
        continue;
      }
      if (before && before.b !== b) touched.add(before.b);
      if (!before || before.b !== b) touched.add(b);
      this.cursors.set(pid, { b, x, y, a, at: now });
    }
    for (const pid of m.l ?? []) {
      const before = this.cursors.get(pid);
      if (before) {
        this.cursors.delete(pid);
        touched.add(before.b);
      }
    }
    for (const t of m.d ?? []) this.downListeners.get(t[1])?.forEach((fn) => fn(t));
    for (const [pid, b, e, k, v] of m.g ?? []) if (pid !== this.me) this.onDrag?.(b, e, k, v);
    // Positions are read every frame by the cursor layers; only membership changes re-render.
    for (const b of touched) this.blockListeners.get(b)?.forEach((fn) => fn());
    if (touched.size) this.notify();
  }

  private clearCursors() {
    const blocks = new Set([...this.cursors.values()].map((c) => c.b));
    this.cursors.clear();
    for (const b of blocks) this.blockListeners.get(b)?.forEach((fn) => fn());
  }

  // ---- outbound -----------------------------------------------------------------

  private raw(m: ClientMsg) {
    if (this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  setInterest(ids: number[]) {
    const next = [...new Set(ids)].slice(0, 40).sort((a, b) => a - b);
    if (next.join() === this.interest.join()) return;
    this.interest = next;
    this.raw({ t: "v", ids: next });
  }

  /** Cursor over card `b` at basis-point coords (plus its element anchor); `b = 0` hides it. Throttled. */
  move(b: number, x: number, y: number, a?: string | null) {
    this.pendingMove = b === 0 ? { t: "c", b: 0, x: 0, y: 0 } : a ? { t: "c", b, x, y, a } : { t: "c", b, x, y };
    const wait = SEND_EVERY_MS - (Date.now() - this.lastSentAt);
    if (wait <= 0) return this.flushMove();
    this.moveTimer ??= setTimeout(() => {
      this.moveTimer = null;
      this.flushMove();
    }, wait);
  }

  private flushMove(force = false) {
    const m = this.pendingMove;
    if (!m) return;
    const key = JSON.stringify(m);
    if (!force && key === this.lastSent) return;
    if (this.raw(m)) {
      this.lastSent = key;
      this.lastSentAt = Date.now();
    }
  }

  press(b: number, x: number, y: number, a?: string | null) {
    this.raw(a ? { t: "d", b, x, y, a } : { t: "d", b, x, y });
  }

  drag(b: number, e: string, k: string, v: number | string) {
    const id = `${b}:${e}:${k}`;
    const now = Date.now();
    if (now - (this.dragAt.get(id) ?? 0) < DRAG_EVERY_MS) return;
    this.dragAt.set(id, now);
    this.raw({ t: "g", b, e, k, v });
  }

  // ---- subscriptions --------------------------------------------------------------

  /** Status, roster or anyone's card changed. */
  subscribe(fn: Fn) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Someone arrived on or left card `b`. */
  subscribeBlock(b: number, fn: Fn) {
    let set = this.blockListeners.get(b);
    if (!set) this.blockListeners.set(b, (set = new Set()));
    set.add(fn);
    return () => {
      set!.delete(fn);
    };
  }

  /** Someone pressed on card `b`. */
  subscribeDowns(b: number, fn: (t: CursorTuple) => void) {
    let set = this.downListeners.get(b);
    if (!set) this.downListeners.set(b, (set = new Set()));
    set.add(fn);
    return () => {
      set!.delete(fn);
    };
  }

  private version = 0;
  getVersion = () => this.version;
  private notify() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  /** People on card `b` right now (stable order). */
  peopleOn(b: number): string[] {
    const out: string[] = [];
    for (const [pid, c] of this.cursors) if (c.b === b) out.push(pid);
    return out.sort();
  }
}
