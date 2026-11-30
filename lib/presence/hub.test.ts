import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { memoryBus } from "./bus";
import { Hub, MAX_CURSORS_PER_FRAME, mergeBusMsgs, type Sock } from "./hub";
import { publicId } from "./identity";
import type { ServerMsg } from "./protocol";

class FakeSock implements Sock {
  out: ServerMsg[] = [];
  closed: number | null = null;
  bufferedAmount = 0;
  send(d: string) {
    this.out.push(JSON.parse(d));
  }
  close(code = 1000) {
    this.closed = code;
  }
  frames() {
    return this.out.filter((m): m is ServerMsg & { t: "f" } => m.t === "f");
  }
  rosters() {
    return this.out.filter((m): m is ServerMsg & { t: "r" } => m.t === "r");
  }
}

const A = "viewer-aaaaaaaa";
const B = "viewer-bbbbbbbb";
const C = "viewer-cccccccc";
const msg = (o: object) => JSON.stringify(o);
// The memory bus delivers on microtasks (not faked), so a few awaits drain it.
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("Hub", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "Date"] }));
  afterEach(() => vi.useRealTimers());

  function makeHub(group = new Set<(p: string) => void>(), instanceId = "i1") {
    const hub = new Hub({ bus: memoryBus(group), instanceId });
    hub.start();
    return hub;
  }

  it("greets with the public id and a roster", () => {
    const hub = makeHub();
    const s = new FakeSock();
    hub.connect(s, A);
    expect(s.out[0]).toEqual({ t: "hi", id: publicId(A) });
    expect(s.out[1]).toEqual({ t: "r", n: 1, ids: [publicId(A)] });
    hub.stop();
  });

  it("forwards cursors only to sockets that can see that card, never back to the sender", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const c = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    const cc = hub.connect(c, C);
    cb.onMessage(msg({ t: "v", ids: [7] }));
    cc.onMessage(msg({ t: "v", ids: [8] }));
    ca.onMessage(msg({ t: "v", ids: [7] }));
    ca.onMessage(msg({ t: "c", b: 7, x: 5000, y: 2500 }));
    hub.tick();
    expect(b.frames().at(-1)?.c).toEqual([[publicId(A), 7, 5000, 2500]]);
    expect(c.frames()).toHaveLength(0);
    expect(a.frames()).toHaveLength(0);
    hub.stop();
  });

  it("hides a cursor that moves to a card the viewer can't see", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    cb.onMessage(msg({ t: "v", ids: [7] }));
    ca.onMessage(msg({ t: "c", b: 7, x: 1, y: 1 }));
    hub.tick();
    ca.onMessage(msg({ t: "c", b: 9, x: 1, y: 1 }));
    hub.tick();
    expect(b.frames().at(-1)?.c).toEqual([[publicId(A), 0, 0, 0]]);
    hub.stop();
  });

  it("shows people already on a card when it scrolls into view", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    ca.onMessage(msg({ t: "c", b: 3, x: 10, y: 20 }));
    hub.tick();
    expect(b.frames()).toHaveLength(0);
    cb.onMessage(msg({ t: "v", ids: [3] }));
    expect(b.frames().at(-1)?.c).toEqual([[publicId(A), 3, 10, 20]]);
    hub.stop();
  });

  it("drops malformed messages and closes sockets that flood", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    cb.onMessage(msg({ t: "v", ids: [1] }));
    ca.onMessage("not json");
    ca.onMessage(msg({ t: "c", b: 1, x: 99999, y: 0 }));
    hub.tick();
    expect(b.frames()).toHaveLength(0);
    for (let i = 0; i < 400; i++) ca.onMessage(msg({ t: "c", b: 1, x: 1, y: 1 }));
    expect(a.closed).toBe(1008);
    hub.stop();
  });

  it("keeps a reconnecting person online through the leave grace, then reports them gone", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    hub.connect(b, B);
    ca.close();
    hub.roster();
    expect(b.rosters().at(-1)?.n).toBe(2); // still in grace
    const a2 = new FakeSock();
    hub.connect(a2, A); // came back
    vi.advanceTimersByTime(5_000);
    expect(b.frames().some((f) => f.l?.includes(publicId(A)))).toBe(false);
    hub.connect(new FakeSock(), C).close();
    vi.advanceTimersByTime(5_000);
    hub.tick();
    expect(b.frames().some((f) => f.l?.includes(publicId(C)))).toBe(true);
    hub.stop();
  });

  it("shares cursors and rosters across instances over the bus", async () => {
    const group = new Set<(p: string) => void>();
    const h1 = makeHub(group, "i1");
    const h2 = makeHub(group, "i2");
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = h1.connect(a, A);
    const cb = h2.connect(b, B);
    cb.onMessage(msg({ t: "v", ids: [4] }));
    ca.onMessage(msg({ t: "c", b: 4, x: 100, y: 200 }));
    h1.tick();
    await flush();
    expect(b.frames().at(-1)?.c).toEqual([[publicId(A), 4, 100, 200]]);
    h1.roster();
    await flush();
    h2.roster();
    await flush();
    expect(b.rosters().at(-1)?.n).toBe(2);
    h1.roster(); // i1 learns about i2's people from i2's roster, and tells its sockets on its next beat
    await flush();
    expect(a.rosters().at(-1)?.n).toBe(2);
    // i1 goes silent: i2 forgets its people after the TTL.
    h1.stop();
    vi.advanceTimersByTime(8_000);
    h2.roster();
    expect(b.rosters().at(-1)?.n).toBe(1);
    expect(b.frames().some((f) => f.l?.includes(publicId(A)))).toBe(true);
    h2.stop();
  });

  it("splits big ticks so each bus payload stays under the NOTIFY limit", () => {
    const sizes: number[] = [];
    const hub = new Hub({ bus: { publish: (p) => void sizes.push(p.length), subscribe: () => () => {} }, instanceId: "i1" });
    for (let i = 0; i < 600; i++) hub.connect(new FakeSock(), `viewer-${String(i).padStart(8, "0")}`).onMessage(msg({ t: "c", b: 1, x: 1, y: 1 }));
    hub.tick();
    expect(sizes.length).toBeGreaterThan(1);
    expect(Math.max(...sizes)).toBeLessThan(8000);
  });

  it("forwards drag previews and click ripples to viewers of that card", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    cb.onMessage(msg({ t: "v", ids: [2] }));
    ca.onMessage(msg({ t: "g", b: 2, e: "slider", k: "value", v: 42 }));
    ca.onMessage(msg({ t: "d", b: 2, x: 1, y: 2 }));
    hub.tick();
    const f = b.frames().at(-1)!;
    expect(f.g).toEqual([[publicId(A), 2, "slider", "value", 42]]);
    expect(f.d).toEqual([[publicId(A), 2, 1, 2]]);
    hub.stop();
  });

  it("caps how many cursors one viewer receives on a crowded card", () => {
    const hub = makeHub();
    const watcher = new FakeSock();
    hub.connect(watcher, A).onMessage(msg({ t: "v", ids: [1] }));
    for (let i = 0; i < 80; i++) hub.connect(new FakeSock(), `viewer-${String(i).padStart(8, "0")}`).onMessage(msg({ t: "c", b: 1, x: i, y: i }));
    hub.tick();
    expect(watcher.frames().at(-1)?.c).toHaveLength(MAX_CURSORS_PER_FRAME);
    hub.stop();
  });

  it("merges unsent ticks while the bus is busy (newest cursor per person wins)", () => {
    const m = mergeBusMsgs({ i: "x", c: [["p1", 1, 1, 1], ["p2", 1, 2, 2]], d: [["p1", 1, 0, 0]] }, { i: "x", c: [["p1", 1, 9, 9]], r: ["p1"] });
    expect(m.c).toEqual([["p1", 1, 9, 9], ["p2", 1, 2, 2]]);
    expect(m.d).toEqual([["p1", 1, 0, 0]]);
    expect(m.r).toEqual(["p1"]);
  });

  it("sends a slow bus one merged tick instead of a queue", async () => {
    const sent: string[] = [];
    let release: () => void = () => {};
    const bus = { publish: (p: string) => (sent.push(p), new Promise<void>((r) => (release = r))), subscribe: () => () => {} };
    const hub = new Hub({ bus, instanceId: "i1" });
    const ca = hub.connect(new FakeSock(), A);
    for (let k = 0; k < 5; k++) {
      ca.onMessage(msg({ t: "c", b: 1, x: k, y: k }));
      hub.tick();
    }
    expect(sent).toHaveLength(1);
    release();
    await flush();
    expect(sent).toHaveLength(2);
    expect(JSON.parse(sent[1]).c).toEqual([[publicId(A), 1, 4, 4]]);
  });

  it("carries element anchors for cursors, clicks and late viewers", () => {
    const hub = makeHub();
    const a = new FakeSock();
    const b = new FakeSock();
    const ca = hub.connect(a, A);
    const cb = hub.connect(b, B);
    cb.onMessage(msg({ t: "v", ids: [5] }));
    ca.onMessage(msg({ t: "c", b: 5, x: 1, y: 2, a: "s.0.1~k3@5000,5000" }));
    ca.onMessage(msg({ t: "d", b: 5, x: 1, y: 2, a: "s.0.1~k3@100,9000" }));
    hub.tick();
    expect(b.frames().at(-1)?.c).toEqual([[publicId(A), 5, 1, 2, "s.0.1~k3@5000,5000"]]);
    expect(b.frames().at(-1)?.d).toEqual([[publicId(A), 5, 1, 2, "s.0.1~k3@100,9000"]]);
    const late = new FakeSock();
    hub.connect(late, C).onMessage(msg({ t: "v", ids: [5] }));
    expect(late.frames().at(-1)?.c).toEqual([[publicId(A), 5, 1, 2, "s.0.1~k3@5000,5000"]]);
    hub.stop();
  });

  it("keeps every bus payload under the NOTIFY limit even with long anchors", () => {
    const sizes: number[] = [];
    const hub = new Hub({ bus: { publish: (p) => void sizes.push(p.length), subscribe: () => () => {} }, instanceId: "i1" });
    const long = `s${".12".repeat(40)}~abc@10000,10000`;
    for (let i = 0; i < 300; i++) hub.connect(new FakeSock(), `viewer-${String(i).padStart(8, "0")}`).onMessage(msg({ t: "c", b: 1, x: 1, y: 1, a: long }));
    hub.tick();
    expect(sizes.length).toBeGreaterThan(5);
    expect(Math.max(...sizes)).toBeLessThan(8000);
  });
});
