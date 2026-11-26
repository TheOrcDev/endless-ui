import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

/** Finished specimens kept in the database (the page shows the newest FEED_WINDOW). */
export const KEEP_DONE_BLOCKS = 100;

/**
 * Keep every table bounded. Runs after each block in one transaction.
 * Deleting a block cascades to its patches.
 */
export async function housekeeping(): Promise<void> {
  const db = getDb();
  await db.batch([
    db.execute(sql`
      delete from blocks
       where status = 'done'
         and id < (select coalesce(min(id), 0) from (select id from blocks where status = 'done' order by id desc limit ${KEEP_DONE_BLOCKS}) keep)`),
    db.execute(sql`delete from blocks where status = 'failed' and created_at < now() - interval '1 hour'`),
    db.execute(sql`delete from blocks where status = 'building' and created_at < now() - interval '2 minutes'`),
    db.execute(sql`delete from heartbeats where seen_at < now() - interval '5 minutes'`),
  ]);
}
