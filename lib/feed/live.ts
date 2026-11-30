import "server-only";

import { getRealtime } from "@/lib/realtime/server";

import { blockStateQuery, buildingPatchesQuery, feedBlocksQuery } from "./queries";

export const sealFeedBlocks = () => getRealtime().seal({ query: feedBlocksQuery() });
export const sealBuildingPatches = () => getRealtime().seal({ query: buildingPatchesQuery() });
export const sealBlockState = () => getRealtime().seal({ query: blockStateQuery() });

/** Read and seal the same queries; the stream's first result replaces these rows. */
export async function loadFeed() {
  const [blocks, patches, state, blocksQuery, patchesQuery, stateQuery] = await Promise.all([
    feedBlocksQuery(),
    buildingPatchesQuery(),
    blockStateQuery(),
    sealFeedBlocks(),
    sealBuildingPatches(),
    sealBlockState(),
  ]);
  return { blocks, patches, state, blocksQuery, patchesQuery, stateQuery };
}

export type LoadedFeed = Awaited<ReturnType<typeof loadFeed>>;
