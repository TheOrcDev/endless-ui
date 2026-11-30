import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SharedStateStore, type StateRow } from "./client";
import { stateId } from "./rules";

const ID = stateId(7, "sw", "checked");
const row = (value: unknown, el = "sw", key = "checked"): StateRow => ({ block_id: 7, el_key: el, key, value, set_by: "someone" });

function makeStore({ ok = true, me = "mepid00000", writes = true } = {}) {
  const calls: Record<string, unknown>[] = [];
  const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response(ok ? "{}" : "{}", { status: ok ? 200 : 422 });
  }) as unknown as typeof fetch;
  const store = new SharedStateStore({ viewerId: () => "viewer-123456", myPid: () => me, writes, fetchImpl });
  return { store, calls };
}

const settle = async () => {
  await vi.advanceTimersByTimeAsync(300);
};

describe("SharedStateStore", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows the shared row, and a person's change at once (then writes it)", async () => {
    const { store, calls } = makeStore();
    store.setRows([row(false)]);
    expect(store.get(ID)).toBe(false);
    store.change(7, "sw", "checked", true, "mouse");
    expect(store.get(ID)).toBe(true);
    await settle();
    expect(calls).toEqual([{ viewerId: "viewer-123456", blockId: 7, el: "sw", key: "checked", value: true }]);
    // The shared row catches up and takes over.
    store.setRows([row(true)]);
    expect(store.get(ID)).toBe(true);
  });

  it("keeps a pending change through a stale shared update, then follows newer shared values", async () => {
    const { store } = makeStore();
    store.setRows([row(false)]);
    store.change(7, "sw", "checked", true, "keyboard");
    store.setRows([row(false, "sw"), row(1, "other", "value")]); // unrelated row changed meanwhile
    expect(store.get(ID)).toBe(true);
    await settle();
    store.setRows([row(true)]);
    store.setRows([row(false)]); // someone else flips it back
    expect(store.get(ID)).toBe(false);
  });

  it("falls back to the shared value when a write is refused", async () => {
    const { store } = makeStore({ ok: false });
    store.setRows([row(false)]);
    store.change(7, "sw", "checked", true, "mouse");
    expect(store.get(ID)).toBe(true);
    await settle();
    expect(store.get(ID)).toBe(false);
  });

  it("keeps agent and code changes local (no write)", async () => {
    const { store, calls } = makeStore();
    store.setRows([row(false)]);
    store.change(7, "sw", "checked", true, "agent");
    store.change(7, "sw", "checked", true, "programmatic");
    expect(store.get(ID)).toBe(true);
    await settle();
    expect(calls).toHaveLength(0);
    // A shared change replaces the local agent value.
    store.setRows([row(false), row("x", "other", "value")]);
    store.setRows([row(true)]);
    store.setRows([row(false)]);
    expect(store.get(ID)).toBe(false);
  });

  it("reports the agent's change when this tab is a reporter for a running script", async () => {
    const { store, calls } = makeStore({ me: "mepid00000" });
    store.setRows([row(false), { block_id: 7, el_key: "$script", key: "run", value: { status: "playing", step: 0, n: 2, rep: ["mepid00000"] }, set_by: "ai" }]);
    expect(store.run(7)?.status).toBe("playing");
    store.change(7, "sw", "checked", true, "agent");
    await settle();
    expect(calls).toEqual([{ viewerId: "viewer-123456", blockId: 7, el: "sw", key: "checked", value: true, script: true }]);
  });

  it("doesn't report when it isn't a reporter", async () => {
    const { store, calls } = makeStore({ me: "otherpid00" });
    store.setRows([{ block_id: 7, el_key: "$script", key: "run", value: { status: "playing", step: 0, n: 2, rep: ["mepid00000"] }, set_by: "ai" }]);
    store.change(7, "sw", "checked", true, "agent");
    await settle();
    expect(calls).toHaveLength(0);
  });

  it("shows someone else's mid-drag value briefly, and streams our own", async () => {
    const { store } = makeStore();
    const drags: unknown[] = [];
    store.setSendDrag((...a) => drags.push(a));
    const SL = stateId(7, "sl", "value");
    store.setRows([row(10, "sl", "value")]);
    store.setPreview(7, "sl", "value", 55);
    expect(store.get(SL)).toBe(55);
    await vi.advanceTimersByTimeAsync(1_300);
    expect(store.get(SL)).toBe(10);
    store.change(7, "sl", "value", 60, "mouse", { preview: true });
    expect(drags).toEqual([[7, "sl", "value", 60]]);
  });

  it("with multiplayer off, a person's change stays in this tab", async () => {
    const { store, calls } = makeStore({ writes: false });
    store.change(7, "sw", "checked", true, "mouse");
    expect(store.get(ID)).toBe(true);
    await settle();
    expect(calls).toHaveLength(0);
  });

  it("notifies only the control that changed", () => {
    const { store } = makeStore();
    const a = vi.fn();
    const b = vi.fn();
    store.subscribe(ID, a);
    store.subscribe(stateId(7, "other", "value"), b);
    store.setRows([row(true)]);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });
});
