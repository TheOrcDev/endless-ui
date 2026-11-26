import { asc, desc, eq } from "drizzle-orm";

import { getDb, schema } from "@/lib/db/client";

const { blocks, blockPatches } = schema;

/** How many finished specimens the page keeps live. */
export const FEED_WINDOW = 40;

/** Q1: the rolling window of finished specimens, newest first. */
export function doneBlocksQuery() {
  return getDb()
    .select({
      id: blocks.id,
      component: blocks.component,
      style: blocks.style,
      style_label: blocks.style_label,
      spec: blocks.spec,
      prompt: blocks.prompt,
      model: blocks.model,
      build_ms: blocks.build_ms,
    })
    .from(blocks)
    .where(eq(blocks.status, "done"))
    .orderBy(desc(blocks.id))
    .limit(FEED_WINDOW);
}

/** Q2: patch lines of the block currently being built. */
export function buildingPatchesQuery() {
  return getDb()
    .select({
      id: blocks.id,
      component: blocks.component,
      style: blocks.style,
      style_label: blocks.style_label,
      model: blocks.model,
      seq: blockPatches.seq,
      line: blockPatches.line,
    })
    .from(blockPatches)
    .innerJoin(blocks, eq(blocks.id, blockPatches.block_id))
    .where(eq(blocks.status, "building"))
    .orderBy(asc(blockPatches.block_id), asc(blockPatches.seq));
}

export type DoneBlockRow = Awaited<ReturnType<typeof doneBlocksQuery>>[number];
export type BuildingPatchRow = Awaited<ReturnType<typeof buildingPatchesQuery>>[number];
