import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

export const LEASE_SECONDS = 60;

export interface Lease {
  owner: string;
}

/**
 * Try to become the one generator. A single conditional UPDATE … RETURNING
 * is atomic in Postgres, so exactly one concurrent caller can win.
 */
export async function claimLease(owner: string = randomUUID()): Promise<Lease | null> {
  const rows = await getDb().execute<{ lease_owner: string }>(sql`
    update generator
       set lease_until = now() + make_interval(secs => ${LEASE_SECONDS}), lease_owner = ${owner}
     where id = 1 and lease_until < now() and not paused
     returning lease_owner`);
  return rows.rows.length ? { owner } : null;
}

/** Extend our lease. Returns false if we lost it (expired and taken, or paused). */
export async function renewLease(lease: Lease): Promise<boolean> {
  const rows = await getDb().execute(sql`
    update generator
       set lease_until = now() + make_interval(secs => ${LEASE_SECONDS})
     where id = 1 and lease_owner = ${lease.owner} and not paused
     returning id`);
  return rows.rows.length > 0;
}

export async function releaseLease(lease: Lease): Promise<void> {
  await getDb().execute(sql`update generator set lease_until = 'epoch', lease_owner = null where id = 1 and lease_owner = ${lease.owner}`);
}
