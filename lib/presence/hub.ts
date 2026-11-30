/**
 * Presence hub: one per server instance. Holds this instance's sockets,
 * batches their cursor activity into 100 ms ticks, shares each tick with the
 * other instances over a Bus (Postgres LISTEN/NOTIFY in production), and
 * forwards everyone's activity to each local socket, filtered by the cards
 * that socket can see.
 *
 * Transport-agnostic on purpose: the Vercel WebSocket route, the local dev
 * server and the unit tests all drive the same class.
 */
import { publicId } from "./identity";
import { type CursorTuple, type DragTuple, parseClientMsg, type ServerMsg } from "./protocol";

export interface Sock {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  /** Bytes queued but not yet sent (ws exposes this); used for backpressure. */
  readonly bufferedAmount?: number;
}

/** Cross-instance fan-out. `publish` must also be safe to call when nobody listens. */
export interface Bus {
  publish(payload: string): void | Promise<void>;
  subscribe(fn: (payload: string) => void): () => void;
  close?(): void | Promise<void>;
}

/** What instances tell each other each tick (and every roster interval). */
export interface BusMsg {
  i: string;
  c?: CursorTuple[];
  d?: CursorTuple[];
  g?: DragTuple[];
  l?: string[];
  /** Full list of this instance's online public ids. */
  r?: string[];
}

export interface HubOptions {
  bus: Bus;
  instanceId: string;
  tickMs?: number;
  rosterMs?: number;
  /** Forget another instance's roster (and its people) after this long without news. */
  ttlMs?: number;
  /** A closed socket's person stays "online" this long, so reconnects don't flicker. */
  leaveGraceMs?: number;
  now?: () => number;
  log?: (msg: string) => void;
}

/** Where someone's pointer is: card-relative fallback plus the element anchor. */
interface Cursor {
  b: number;
  x: number;
  y: number;
  a?: string;
}

const tuple = (pid: string, c: Cursor): CursorTuple => (c.a ? [pid, c.b, c.x, c.y, c.a] : [pid, c.b, c.x, c.y]);

interface Conn {
  id: number;
  pid: string;
  sock: Sock;
  interest: Set<number>;
  /** Remote cursors this socket currently shows (so moving off-screen can hide them). */
  shown: Set<string>;
  cursor: Cursor | null;
  dirty: boolean;
  downs: CursorTuple[];
  drags: DragTuple[];
  rateWindow: number;
  rateCount: number;
  lastRoster: string;
}

/** Messages a socket may send per second before extras are dropped / it's closed. */
const SOFT_RATE = 60;
const HARD_RATE = 300;
/** Skip frames for a socket that has this much unsent data (slow client). */
const MAX_BUFFERED = 256 * 1024;
/** Postgres NOTIFY payloads must stay under 8000 bytes. */
const MAX_BUS_BYTES = 7_000;
const MAX_ROSTER_IDS = 50;
/** Cursors forwarded to one socket per tick (people already shown first). Bounds egress on a crowded card. */
export const MAX_CURSORS_PER_FRAME = 30;

export class Hub {
  private conns = new Map<number, Conn>();
  private nextId = 1;
  private remote = new Map<string, { ids: Set<string>; at: number }>();
  /** Latest known cursor of every online person (local and remote). */
  private lastCursor = new Map<string, Cursor & { at: number }>();
  private leaving = new Map<string, ReturnType<typeof setTimeout>>();
  private left: string[] = [];
  private timers: ReturnType<typeof setInterval>[] = [];
  private unsubscribe: (() => void) | null = null;
  private inflight = false;
  private pending: BusMsg | null = null;
  private readonly o: Required<Omit<HubOptions, "log">> & { log: (m: string) => void };

  constructor(opts: HubOptions) {
    this.o = {
      tickMs: 100,
      rosterMs: 2_000,
      ttlMs: 7_000,
      leaveGraceMs: 4_000,
      now: Date.now,
      log: () => {},
      ...opts,
    };
  }

  get size() {
    return this.conns.size;
  }

  start() {
    if (this.timers.length) return;
    this.unsubscribe = this.o.bus.subscribe((p) => this.onBus(p));
    this.timers.push(setInterval(() => this.tick(), this.o.tickMs));
    this.timers.push(setInterval(() => this.roster(), this.o.rosterMs));
  }

  stop() {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.unsubscribe?.();
    this.unsubscribe = null;
    for (const t of this.leaving.values()) clearTimeout(t);
    this.leaving.clear();
  }

  /** Attach a socket. Returns handlers for its messages and its close. */
  connect(sock: Sock, viewerId: string) {
    const pid = publicId(viewerId);
    const conn: Conn = {
      id: this.nextId++,
      pid,
      sock,
      interest: new Set(),
      shown: new Set(),
      cursor: null,
      dirty: false,
      downs: [],
      drags: [],
      rateWindow: 0,
      rateCount: 0,
      lastRoster: "",
    };
    this.conns.set(conn.id, conn);
    const pending = this.leaving.get(pid);
    if (pending) {
      clearTimeout(pending);
      this.leaving.delete(pid);
    }
    this.send(conn, { t: "hi", id: pid });
    // Everyone here learns about the newcomer now (other instances on their next roster beat).
    const roster = this.rosterMsg();
    for (const c of this.conns.values()) this.sendRoster(c, roster);
    return {
      pid,
      onMessage: (raw: string) => this.onMessage(conn, raw),
      close: () => this.disconnect(conn),
    };
  }

  // ---- inbound --------------------------------------------------------------

  private onMessage(conn: Conn, raw: string) {
    const now = this.o.now();
    const sec = Math.floor(now / 1000);
    if (sec !== conn.rateWindow) {
      conn.rateWindow = sec;
      conn.rateCount = 0;
    }
    conn.rateCount++;
    if (conn.rateCount > HARD_RATE) {
      conn.sock.close(1008, "too many messages");
      this.disconnect(conn);
      return;
    }
    if (conn.rateCount > SOFT_RATE) return;
    const m = parseClientMsg(raw);
    if (!m) return;
    switch (m.t) {
      case "c":
        conn.cursor = m.b === 0 ? { b: 0, x: 0, y: 0 } : { b: m.b, x: m.x, y: m.y, a: m.a };
        conn.dirty = true;
        break;
      case "d":
        if (conn.downs.length < 5) conn.downs.push(tuple(conn.pid, m));
        break;
      case "v": {
        const before = conn.interest;
        conn.interest = new Set(m.ids);
        // Show people already sitting on cards that just came into view.
        const c: CursorTuple[] = [];
        for (const [pid, cur] of this.lastCursor) {
          if (pid === conn.pid || cur.b === 0) continue;
          if (conn.shown.size >= MAX_CURSORS_PER_FRAME) break;
          if (conn.interest.has(cur.b) && !before.has(cur.b) && now - cur.at < this.o.ttlMs * 4) {
            c.push(tuple(pid, cur));
            conn.shown.add(pid);
          }
        }
        if (c.length) this.send(conn, { t: "f", c });
        break;
      }
      case "g":
        if (conn.drags.length < 10) conn.drags.push([conn.pid, m.b, m.e, m.k, m.v]);
        break;
    }
  }

  private disconnect(conn: Conn) {
    if (!this.conns.delete(conn.id)) return;
    const pid = conn.pid;
    if (this.hasLocal(pid)) return;
    // Wait a moment: a rotating socket reconnects within a second or two.
    const t = setTimeout(() => {
      this.leaving.delete(pid);
      if (this.hasLocal(pid)) return;
      this.left.push(pid);
      this.lastCursor.delete(pid);
    }, this.o.leaveGraceMs);
    this.leaving.set(pid, t);
  }

  private hasLocal(pid: string) {
    for (const c of this.conns.values()) if (c.pid === pid) return true;
    return false;
  }

  // ---- tick -----------------------------------------------------------------

  /** Collect this instance's activity, share it, and deliver it locally. Public for tests. */
  tick() {
    const c: CursorTuple[] = [];
    const d: CursorTuple[] = [];
    const g: DragTuple[] = [];
    const now = this.o.now();
    for (const conn of this.conns.values()) {
      if (conn.dirty && conn.cursor) {
        c.push(tuple(conn.pid, conn.cursor));
        this.lastCursor.set(conn.pid, { ...conn.cursor, at: now });
        conn.dirty = false;
      }
      d.push(...conn.downs.splice(0));
      g.push(...conn.drags.splice(0));
    }
    const l = this.left.splice(0);
    if (!c.length && !d.length && !g.length && !l.length) return;
    this.publish({ i: this.o.instanceId, c, d, g, l });
    this.deliver(c, d, g, l);
  }

  /** Share this instance's roster; expire silent instances; tell sockets who's online. Public for tests. */
  roster() {
    const now = this.o.now();
    const mine = this.localPids();
    this.publish({ i: this.o.instanceId, r: [...mine] });
    const gone: string[] = [];
    for (const [inst, r] of this.remote) {
      if (now - r.at > this.o.ttlMs) {
        this.remote.delete(inst);
        for (const pid of r.ids) if (!this.isOnline(pid)) gone.push(pid);
      }
    }
    for (const pid of gone) this.lastCursor.delete(pid);
    if (gone.length) this.deliver([], [], [], gone);
    const msg = this.rosterMsg();
    for (const conn of this.conns.values()) this.sendRoster(conn, msg);
  }

  private onBus(payload: string) {
    let m: BusMsg;
    try {
      m = JSON.parse(payload) as BusMsg;
    } catch {
      return;
    }
    if (!m || typeof m.i !== "string" || m.i === this.o.instanceId) return;
    const now = this.o.now();
    if (Array.isArray(m.r)) {
      this.remote.set(m.i, { ids: new Set(m.r.filter((x) => typeof x === "string")), at: now });
      return;
    }
    const entry = this.remote.get(m.i);
    if (entry) entry.at = now;
    else this.remote.set(m.i, { ids: new Set((m.c ?? []).map((t) => t[0])), at: now });
    const c = m.c ?? [];
    for (const t of c) {
      this.lastCursor.set(t[0], { b: t[1], x: t[2], y: t[3], a: t[4], at: now });
      this.remote.get(m.i)!.ids.add(t[0]);
    }
    const l = (m.l ?? []).filter((pid) => !this.hasLocal(pid));
    for (const pid of l) {
      this.lastCursor.delete(pid);
      this.remote.get(m.i)?.ids.delete(pid);
    }
    this.deliver(c, m.d ?? [], m.g ?? [], l);
  }

  // ---- outbound -------------------------------------------------------------

  private deliver(c: CursorTuple[], d: CursorTuple[], g: DragTuple[], l: string[]) {
    for (const conn of this.conns.values()) {
      const fc: CursorTuple[] = [];
      const fresh: CursorTuple[] = [];
      for (const t of c) {
        const [pid, b] = t;
        if (pid === conn.pid) continue;
        if (b !== 0 && conn.interest.has(b)) {
          if (conn.shown.has(pid)) fc.push(t);
          else fresh.push(t);
        } else if (conn.shown.delete(pid)) {
          fc.push([pid, 0, 0, 0]); // moved somewhere this socket can't see
        }
      }
      // A crowded card: keep updating the people already on screen, add newcomers while there's room.
      for (const t of fresh) {
        if (conn.shown.size >= MAX_CURSORS_PER_FRAME) break;
        fc.push(t);
        conn.shown.add(t[0]);
      }
      if (fc.length > MAX_CURSORS_PER_FRAME) fc.length = MAX_CURSORS_PER_FRAME;
      const fd = d.filter((t) => t[0] !== conn.pid && conn.interest.has(t[1]));
      const fg = g.filter((t) => t[0] !== conn.pid && conn.interest.has(t[1]));
      const fl = l.filter((pid) => pid !== conn.pid);
      for (const pid of fl) conn.shown.delete(pid);
      if (!fc.length && !fd.length && !fg.length && !fl.length) continue;
      const msg: ServerMsg = { t: "f" };
      if (fc.length) msg.c = fc;
      if (fd.length) msg.d = fd;
      if (fg.length) msg.g = fg;
      if (fl.length) msg.l = fl;
      this.send(conn, msg);
    }
  }

  private send(conn: Conn, msg: ServerMsg) {
    if ((conn.sock.bufferedAmount ?? 0) > MAX_BUFFERED && msg.t === "f") return;
    try {
      conn.sock.send(JSON.stringify(msg));
    } catch {
      // socket closing; its close handler cleans up
    }
  }

  private sendRoster(conn: Conn, msg: ServerMsg & { t: "r" }) {
    const key = `${msg.n}:${msg.ids.join(",")}`;
    if (key === conn.lastRoster) return;
    conn.lastRoster = key;
    this.send(conn, msg);
  }

  private rosterMsg(): ServerMsg & { t: "r" } {
    const all = new Set(this.localPids());
    for (const r of this.remote.values()) for (const pid of r.ids) all.add(pid);
    const ids = [...all].sort();
    return { t: "r", n: ids.length, ids: ids.slice(0, MAX_ROSTER_IDS) };
  }

  private localPids() {
    const s = new Set<string>();
    for (const c of this.conns.values()) s.add(c.pid);
    for (const pid of this.leaving.keys()) s.add(pid);
    return s;
  }

  private isOnline(pid: string) {
    if (this.localPids().has(pid)) return true;
    for (const r of this.remote.values()) if (r.ids.has(pid)) return true;
    return false;
  }

  /**
   * Publish one tick. While a publish is still in flight (the bus is slow or
   * far away), later ticks are merged — newest cursor per person wins — and
   * go out together once it finishes, so a slow bus adds latency, never a
   * growing queue.
   */
  private publish(m: BusMsg) {
    if (this.inflight) {
      this.pending = this.pending ? mergeBusMsgs(this.pending, m) : m;
      return;
    }
    this.inflight = true;
    const sends = splitBusMsg(m).map((s) => {
      try {
        return Promise.resolve(this.o.bus.publish(s)).catch((e) => this.o.log(`bus publish failed: ${String(e)}`));
      } catch (e) {
        this.o.log(`bus publish failed: ${String(e)}`);
        return Promise.resolve();
      }
    });
    void Promise.all(sends).finally(() => {
      this.inflight = false;
      const next = this.pending;
      this.pending = null;
      if (next) this.publish(next);
    });
  }
}

/** Fold a newer tick into an older unsent one (newest cursor per person wins). */
export function mergeBusMsgs(a: BusMsg, b: BusMsg): BusMsg {
  const out: BusMsg = { i: a.i };
  if (a.c?.length || b.c?.length) {
    const byPid = new Map<string, CursorTuple>();
    for (const t of [...(a.c ?? []), ...(b.c ?? [])]) byPid.set(t[0], t);
    out.c = [...byPid.values()];
  }
  const cat = <T>(x?: T[], y?: T[], max = 200) => {
    const all = [...(x ?? []), ...(y ?? [])];
    return all.length ? all.slice(-max) : undefined;
  };
  const d = cat(a.d, b.d);
  const g = cat(a.g, b.g);
  const l = cat(a.l, b.l, 400);
  if (d) out.d = d;
  if (g) out.g = g;
  if (l) out.l = l;
  const r = b.r ?? a.r;
  if (r) out.r = r;
  return out;
}

/** Split a tick into NOTIFY-sized payloads (each under 8000 bytes). */
export function splitBusMsg(m: BusMsg): string[] {
  const whole = JSON.stringify(m);
  if (whole.length <= MAX_BUS_BYTES) return [whole];
  const out: string[] = [];
  // Fill each payload up to the byte limit (tuples vary in size: anchors are up to 200 chars).
  const push = <K extends "c" | "d" | "g" | "l">(k: K, list: NonNullable<BusMsg[K]>) => {
    let chunk: unknown[] = [];
    let size = 0;
    const flush = () => {
      if (chunk.length) out.push(JSON.stringify({ i: m.i, [k]: chunk }));
      chunk = [];
      size = 0;
    };
    for (const item of list) {
      const n = JSON.stringify(item).length + 1;
      if (size + n > MAX_BUS_BYTES - 64) flush();
      chunk.push(item);
      size += n;
    }
    flush();
  };
  if (m.c?.length) push("c", m.c);
  if (m.d?.length) push("d", m.d);
  if (m.g?.length) push("g", m.g);
  if (m.l?.length) push("l", m.l);
  // A roster replaces the instance's whole list, so it goes once (truncated if huge).
  if (m.r) out.push(JSON.stringify({ i: m.i, r: m.r.slice(0, 400) }));
  return out;
}
