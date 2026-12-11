"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Spec } from "@json-render/core";

import type { ScriptStep } from "@/lib/agent/script";
import { compileLines } from "@/lib/ai/spec-stream";
import { viewerId } from "@/lib/client/viewer";
import type { BlockStateLiveRow, BuildingPatchRow, FeedBlockRow } from "@/lib/feed/queries";
import { publicId } from "@/lib/presence/identity";
import { SharedStateContext, SharedStateStore, type StateRow } from "@/lib/state/client";

import { LiveHeader } from "./live-header";
import { OffscreenPeople, PresenceProvider, usePresence } from "./presence/presence";
import { renewQuery } from "./renew";
import { useFollow } from "./use-follow";
import { useHeartbeat } from "./use-heartbeat";
import { useScriptPlayer } from "./use-script-player";
import { useUiTest } from "./use-ui-test";
import { SpecimenCard } from "./specimen-card";

const INITIAL_VISIBLE = 12;

export interface FeedProps {
  blocksQuery: SealedLiveQuery<FeedBlockRow>;
  patchesQuery: SealedLiveQuery<BuildingPatchRow>;
  initialBlocks: FeedBlockRow[];
  initialPatches: BuildingPatchRow[];
  /** Shared component state (Q3). */
  stateQuery: SealedLiveQuery<BlockStateLiveRow>;
  initialState: BlockStateLiveRow[];
  /** Shared state + live cursors (env MULTIPLAYER, default on). */
  multiplayer: boolean;
  /** Presence socket URL; null = this site's /api/presence. */
  presenceUrl: string | null;
}

export function Feed(props: FeedProps) {
  const [store] = useState(() => {
    const s = new SharedStateStore({ viewerId, myPid: () => publicId(viewerId()), writes: props.multiplayer });
    s.setRows(props.initialState as StateRow[]);
    return s;
  });
  return (
    <SharedStateContext.Provider value={store}>
      <PresenceProvider url={props.presenceUrl} enabled={props.multiplayer} store={store}>
        <FeedInner {...props} store={store} />
      </PresenceProvider>
    </SharedStateContext.Provider>
  );
}

function FeedInner(props: FeedProps & { store: SharedStateStore }) {
  const { store } = props;
  const [blocksQuery] = useState(props.blocksQuery);
  const [patchesQuery] = useState(props.patchesQuery);
  const [stateQuery] = useState(props.stateQuery);
  const renewBlocks = useCallback(() => renewQuery<FeedBlockRow>("blocks"), []);
  const renewPatches = useCallback(() => renewQuery<BuildingPatchRow>("patches"), []);
  const renewState = useCallback(() => renewQuery<BlockStateLiveRow>("state"), []);
  const liveBlocks = useLiveQuery(blocksQuery, { initialData: props.initialBlocks, refreshQuery: renewBlocks });
  const livePatches = useLiveQuery(patchesQuery, { initialData: props.initialPatches, refreshQuery: renewPatches });
  const liveState = useLiveQuery(stateQuery, { initialData: props.initialState, refreshQuery: renewState });
  // If Realtime can't get live, fall back to polling the cached /api/feed.
  const polled = usePollingFallback(liveBlocks.status, liveBlocks.data ?? props.initialBlocks);
  const blocks = polled ? { status: "polling", data: polled.blocks } : liveBlocks;
  const patches = polled ? { data: polled.patches } : livePatches;
  const stateRows = polled ? polled.state : liveState.data;
  useEffect(() => {
    if (stateRows) store.setRows(stateRows as StateRow[]);
  }, [store, stateRows]);
  // Patch lines arrive unordered (cheaper live query); group by block, sort by seq.
  const partials = useMemo(() => {
    const byBlock = new Map<number, BuildingPatchRow[]>();
    for (const p of patches.data ?? []) byBlock.set(p.block_id, [...(byBlock.get(p.block_id) ?? []), p]);
    const out = new Map<number, Spec>();
    for (const [id, rows] of byBlock) out.set(id, compileLines(rows.sort((a, b) => a.seq - b.seq).map((r) => r.line)));
    return out;
  }, [patches.data]);

  // Oldest at the top, newest at the bottom: the wall grows downward.
  const rows = [...(blocks.data ?? [])].sort((a, b) => a.id - b.id);
  const shown = rows.filter((b) => (b.status === "done" && b.spec) || b.status === "building");
  const last = shown.at(-1);
  const { following, jumpToLive } = useFollow(`${last?.id}:${last?.status}:${patches.data?.length ?? 0}`);
  const { viewers: heartbeatViewers, away } = useHeartbeat();
  const presence = usePresence();
  // Exact count from the presence socket when it's up; the heartbeat estimate otherwise.
  const viewers = presence?.status === "open" && presence.roster.n > 0 ? presence.roster.n : heartbeatViewers;
  // Render only the newest few at first (DOM size, hydration cost, layout shift).
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? shown : shown.slice(-INITIAL_VISIBLE);
  const hiddenCount = shown.length - visible.length;
  const idle = useIdle(`${last?.id}:${last?.status}:${patches.data?.length ?? 0}`, last?.status === "building");
  const scripted = shown.filter((b) => b.status === "done").map((b) => ({ id: b.id, script: (b.spec as { script?: ScriptStep[] } | null)?.script ?? [] }));
  const tester = useUiTest();
  const testingId = tester.state.running ? tester.state.blockId : null;
  // A viewer's test run owns the agent: the shared script pauses in this tab until it ends.
  const player = useScriptPlayer(store, scripted, testingId !== null);
  // The bridge only sees one specimen at a time: the one under test, else the one playing, else the newest.
  const agentFocus = testingId ?? player.playingId ?? last?.id ?? null;
  return (
    <div className="flex flex-col gap-6 pb-10">
      <LiveHeader status={blocks.status} viewers={viewers} count={shown.filter((b) => b.status === "done").length} />
      <p className="sr-only" data-testid="feed-status">
        {blocks.status} · {shown.filter((b) => b.status === "done").length} specimens · {patches.data?.length ?? 0} patch lines
      </p>
      {hiddenCount > 0 && (
        <button type="button" className="feed-earlier" onClick={() => setExpanded(true)}>
          Show {hiddenCount} earlier specimen{hiddenCount === 1 ? "" : "s"}
        </button>
      )}
      {visible.map((b) => {
        const building = b.status === "building";
        const partial = partials.get(b.id);
        const spec = building ? (partial && partial.root ? partial : null) : (b.spec as Spec);
        // Same key while building and when done, so the card never remounts.
        return (
          <SpecimenCard
            key={b.id}
            id={b.id}
            component={b.component}
            styleLabel={b.style_label ?? b.style}
            spec={spec}
            building={building}
            prompt={b.prompt}
            model={b.model}
            buildMs={b.build_ms}
            agentHidden={b.id !== agentFocus}
            agent={player.playingId === b.id ? player : null}
            test={{
              state: tester.state.blockId === b.id ? tester.state : null,
              // The shared script plays for everyone every few seconds; a test may start anyway (the script pauses in this tab).
              busy: testingId !== null,
              onStart: () => void tester.start(b.id),
              onStop: tester.stop,
              onDismiss: tester.dismiss,
            }}
          />
        );
      })}
      {shown.length === 0 && blocks.status === "live" && (
        <div className="feed-empty">
          <p className="text-sm font-semibold">The wall is empty.</p>
          <p className="text-xs text-muted-foreground">The first specimen is on its way — the generator wakes up when someone is watching.</p>
        </div>
      )}
      {shown.length > 0 && idle && (
        <p className="feed-idle" role="status">
          {away ? (
            // The AI only builds while someone is watching; an idle tab stops asking (use-heartbeat.ts).
            <>The AI rests while nobody&apos;s watching. Move your mouse or scroll to wake it.</>
          ) : (
            <>
              <span className="live-dot" aria-hidden="true" /> Waking up the generator…
            </>
          )}
        </p>
      )}
      <OffscreenPeople />
      {!following && (
        <button type="button" onClick={jumpToLive} className="jump-to-live">
          ↓ Jump to live
        </button>
      )}
    </div>
  );
}

/** True when nothing is building and nothing has changed for `afterMs`. */
function useIdle(signal: string, building: boolean, afterMs = 20_000) {
  // Remember which signal went quiet; idle only while that is still the current one.
  const [quietSignal, setQuietSignal] = useState<string | null>(null);
  useEffect(() => {
    if (building) return;
    const t = window.setTimeout(() => setQuietSignal(signal), afterMs);
    return () => window.clearTimeout(t);
  }, [signal, building, afterMs]);
  return !building && quietSignal === signal;
}

interface Polled {
  blocks: FeedBlockRow[];
  patches: BuildingPatchRow[];
  state: BlockStateLiveRow[];
}

/**
 * Poll /api/feed every 3 s when Realtime isn't reliably live. Status is
 * sampled once a second; if at least 5 of the last 10 samples weren't live
 * (covers a flapping connection under server load shedding, not just a dead
 * one) we fall back, and stay on polling for 60 s before trusting Realtime again.
 */
function usePollingFallback(status: string, seed: readonly FeedBlockRow[]): Polled | null {
  const [down, setDown] = useState(false);
  const [polled, setPolled] = useState<Polled | null>(null);
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const samples: boolean[] = [];
    let downUntil = 0;
    const t = window.setInterval(() => {
      const st = statusRef.current;
      samples.push(st === "live");
      if (samples.length > 10) samples.shift();
      const now = Date.now();
      if (st === "error" || samples.filter((l) => !l).length >= 5) {
        downUntil = now + 60_000;
        setDown(true);
      } else if (downUntil && now > downUntil && samples.every(Boolean)) {
        downUntil = 0;
        setDown(false);
      }
    }, 1_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!down) return;
    let stop = false;
    let rows = new Map<number, FeedBlockRow>((polled?.blocks ?? seed).map((b) => [b.id, b]));
    const tick = async () => {
      const building = [...rows.values()].filter((b) => b.status === "building").map((b) => b.id);
      const since = building.length ? Math.min(...building) : Math.max(0, ...rows.keys()) + 1;
      try {
        const res = await fetch(`/api/feed?since=${since}`);
        if (res.ok) {
          const data = (await res.json()) as Polled;
          rows = new Map(rows);
          for (const b of data.blocks) rows.set(b.id, b);
          const window_ = [...rows.values()].sort((a, b) => b.id - a.id).slice(0, 40);
          rows = new Map(window_.map((b) => [b.id, b]));
          if (!stop) setPolled({ blocks: window_, patches: data.patches, state: data.state ?? [] });
        }
      } catch {
        // keep trying
      }
      if (!stop) timer = window.setTimeout(tick, 3_000);
    };
    let timer = window.setTimeout(tick, 0);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
    // polled/seed are read once to seed the loop; the loop keeps its own state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [down]);

  return down ? polled : null;
}
