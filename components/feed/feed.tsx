"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { Spec } from "@json-render/core";

import { compileLines } from "@/lib/ai/spec-stream";
import type { BuildingPatchRow, FeedBlockRow } from "@/lib/feed/queries";

import { LiveHeader } from "./live-header";
import { renewQuery } from "./renew";
import { useFollow } from "./use-follow";
import { useHeartbeat } from "./use-heartbeat";
import { SpecimenCard } from "./specimen-card";

export interface FeedProps {
  blocksQuery: SealedLiveQuery<FeedBlockRow>;
  patchesQuery: SealedLiveQuery<BuildingPatchRow>;
  initialBlocks: FeedBlockRow[];
  initialPatches: BuildingPatchRow[];
}

export function Feed(props: FeedProps) {
  const [blocksQuery] = useState(props.blocksQuery);
  const [patchesQuery] = useState(props.patchesQuery);
  const renewBlocks = useCallback(() => renewQuery<FeedBlockRow>("blocks"), []);
  const renewPatches = useCallback(() => renewQuery<BuildingPatchRow>("patches"), []);
  const blocks = useLiveQuery(blocksQuery, { initialData: props.initialBlocks, refreshQuery: renewBlocks });
  const patches = useLiveQuery(patchesQuery, { initialData: props.initialPatches, refreshQuery: renewPatches });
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
  const viewers = useHeartbeat();
  const idle = useIdle(`${last?.id}:${last?.status}:${patches.data?.length ?? 0}`, last?.status === "building");
  return (
    <div className="flex flex-col gap-6 pb-24">
      <LiveHeader status={blocks.status} viewers={viewers} count={shown.filter((b) => b.status === "done").length} />
      <p className="sr-only" data-testid="feed-status">
        {blocks.status} · {shown.filter((b) => b.status === "done").length} specimens · {patches.data?.length ?? 0} patch lines
      </p>
      {shown.map((b) => {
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
          <span className="live-dot" aria-hidden="true" /> Waking up the generator…
        </p>
      )}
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
