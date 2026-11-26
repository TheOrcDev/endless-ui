"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useCallback, useState } from "react";

import type { BuildingPatchRow, FeedBlockRow } from "@/lib/feed/queries";

import { renewQuery } from "./renew";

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
  return (
    <p className="text-sm text-muted-foreground" data-testid="feed-status">
      {blocks.status} · {blocks.data?.length ?? 0} specimens · {patches.data?.length ?? 0} patch lines
    </p>
  );
}
