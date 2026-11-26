import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

/** A viewer counts as present if they sent a heartbeat this recently. */
export const VIEWER_TTL_SECONDS = 90;

export async function viewerCount(): Promise<number> {
  const res = await getDb().execute<{ n: number }>(
    sql`select count(*)::int as n from heartbeats where seen_at > now() - make_interval(secs => ${VIEWER_TTL_SECONDS})`,
  );
  return Number(res.rows[0]?.n ?? 0);
}

/** Ignore refreshes from the same viewer more often than this (cheap flood guard). */
export const MIN_BEAT_INTERVAL_SECONDS = 10;

/** Upsert a heartbeat and return the current viewer count in one round trip. */
export async function touchHeartbeat(viewerId: string): Promise<number> {
  const res = await getDb().execute<{ n: number }>(sql`
    with up as (
      insert into heartbeats (viewer_id, seen_at) values (${viewerId}, now())
      on conflict (viewer_id) do update set seen_at = excluded.seen_at
        where heartbeats.seen_at < now() - make_interval(secs => ${MIN_BEAT_INTERVAL_SECONDS})
      returning viewer_id
    )
    select (select count(*)::int from heartbeats where seen_at > now() - make_interval(secs => ${VIEWER_TTL_SECONDS}) and viewer_id <> ${viewerId}) + 1 as n`);
  return Number(res.rows[0]?.n ?? 1);
}
