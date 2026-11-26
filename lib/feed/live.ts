import "server-only";

import { getRealtime } from "@/lib/realtime/server";

import { buildingPatchesQuery, feedBlocksQuery } from "./queries";

export const sealFeedBlocks = () => getRealtime().seal({ query: feedBlocksQuery() });
export const sealBuildingPatches = () => getRealtime().seal({ query: buildingPatchesQuery() });

/** Read and seal the same queries; the stream's first result replaces these rows. */
export async function loadFeed() {
  const [blocks, patches, blocksQuery, patchesQuery] = await Promise.all([
    feedBlocksQuery(),
    buildingPatchesQuery(),
    sealFeedBlocks(),
    sealBuildingPatches(),
  ]);
  return { blocks, patches, blocksQuery, patchesQuery };
}

export type LoadedFeed = Awaited<ReturnType<typeof loadFeed>>;
