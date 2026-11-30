import type { SealedLiveQuery } from "@neon/realtime/client";

/** Fetch a fresh sealed query from the renewal endpoint. */
export async function renewQuery<Row>(query: "blocks" | "patches" | "state"): Promise<SealedLiveQuery<Row>> {
  const res = await fetch("/api/feed/live-query", { method: "POST", cache: "no-store", body: JSON.stringify({ query }) });
  if (!res.ok) throw new Error(`renew ${query} failed: ${res.status}`);
  return res.json();
}
