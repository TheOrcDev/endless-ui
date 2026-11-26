"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useCallback, useState } from "react";

import type { Spec } from "@json-render/core";

import type { BuildingPatchRow, FeedBlockRow } from "@/lib/feed/queries";

import { renewQuery } from "./renew";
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
  // Oldest at the top, newest at the bottom: the wall grows downward.
  const done = [...(blocks.data ?? [])].filter((b) => b.status === "done" && b.spec).sort((a, b) => a.id - b.id);
  return (
    <div className="flex flex-col gap-6">
      <p className="sr-only" data-testid="feed-status">
        {blocks.status} · {done.length} specimens · {patches.data?.length ?? 0} patch lines
      </p>
      {done.map((b) => (
        <SpecimenCard key={b.id} id={b.id} component={b.component} styleLabel={b.style_label ?? b.style} spec={b.spec as Spec} />
      ))}
    </div>
  );
}
