import { and, desc, gte, inArray } from "drizzle-orm";
import { connection } from "next/server";

import { getDb, schema } from "@/lib/db/client";
import { FEED_WINDOW } from "@/lib/feed/queries";

const { blocks, blockPatches, blockState } = schema;

/**
 * Polling fallback for when Realtime can't connect. Returns feed rows with
 * id >= since (plus in-flight patch lines and shared component state). Cached at the edge for 2 s, so
 * any number of polling viewers costs ~one query every 2 s.
 */
export async function GET(req: Request) {
  await connection();
  const since = Math.max(0, Number(new URL(req.url).searchParams.get("since") ?? 0) || 0);
  const db = getDb();
  const [rows, patches, state] = await Promise.all([
    db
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
      .where(and(gte(blocks.id, since), inArray(blocks.status, ["building", "done"])))
      .orderBy(desc(blocks.id))
      .limit(FEED_WINDOW),
    db.select({ block_id: blockPatches.block_id, seq: blockPatches.seq, line: blockPatches.line }).from(blockPatches),
    db.select({ block_id: blockState.block_id, el_key: blockState.el_key, key: blockState.key, value: blockState.value, set_by: blockState.set_by }).from(blockState),
  ]);
  return Response.json({ blocks: rows, patches, state }, { headers: { "Cache-Control": "public, s-maxage=2, stale-while-revalidate=2" } });
}
