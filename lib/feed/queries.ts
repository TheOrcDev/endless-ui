import { desc, inArray } from "drizzle-orm";

import { getDb, schema } from "@/lib/db/client";

const { blocks, blockPatches } = schema;

/** How many specimens (including the one being built) the page keeps live. */
export const FEED_WINDOW = 40;

/**
 * Q1: the rolling window of specimens, newest first. Includes the block that
 * is currently `building` (spec still null) so its metadata arrives once and
 * the building → done transition is a single row update.
 */
export function feedBlocksQuery() {
  return getDb()
    .select({
      id: blocks.id,
      status: blocks.status,
      component: blocks.component,
      style: blocks.style,
      style_label: blocks.style_label,
      spec: blocks.spec,
      prompt: blocks.prompt,
      model: blocks.model,
      build_ms: blocks.build_ms,
    })
    .from(blocks)
    .where(inArray(blocks.status, ["building", "done"]))
    .orderBy(desc(blocks.id))
    .limit(FEED_WINDOW);
}

/**
 * Q2: patch lines of blocks still being built. Patches are deleted when a
 * block finishes or fails, so this table only ever holds in-flight lines.
 * Kept deliberately narrow (every row goes to every viewer) and UNORDERED:
 * ordered append-only live queries cost ~8x the bandwidth (see
 * docs/spike-results.md). Clients sort by `seq`.
 */
export function buildingPatchesQuery() {
  return getDb().select({ block_id: blockPatches.block_id, seq: blockPatches.seq, line: blockPatches.line }).from(blockPatches);
}

export type FeedBlockRow = Awaited<ReturnType<typeof feedBlocksQuery>>[number];
export type BuildingPatchRow = Awaited<ReturnType<typeof buildingPatchesQuery>>[number];
