import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/lib/db/client";
import { dailyTokenBudget } from "@/lib/generator/budget";
import { isAuthorized } from "@/lib/generator/handoff";
import { VIEWER_TTL_SECONDS } from "@/lib/generator/viewers";

/** Operator stats (x-generator-secret required): throughput, failures, spend, viewers, lease. */
export async function GET(req: Request) {
  await connection();
  if (!isAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const db = getDb();
  const [hour, gen, viewers, recentErrors] = await Promise.all([
    db.execute<{ done: number; failed: number; avg_ms: number | null; tokens: number }>(sql`
      select count(*) filter (where status = 'done')::int as done,
             count(*) filter (where status = 'failed')::int as failed,
             round(avg(build_ms) filter (where status = 'done'))::int as avg_ms,
             coalesce(sum(coalesce(tokens_in, 0) + coalesce(tokens_out, 0)), 0)::int as tokens
        from blocks where created_at > now() - interval '1 hour'`),
    db.execute<{ paused: boolean; tokens_today: number; lease_active: boolean; last_block_at: string }>(sql`
      select paused, tokens_today, lease_until > now() as lease_active, last_block_at from generator where id = 1`),
    db.execute<{ n: number }>(sql`select count(*)::int as n from heartbeats where seen_at > now() - make_interval(secs => ${VIEWER_TTL_SECONDS})`),
    db.execute<{ id: number; error: string }>(sql`select id, error from blocks where status = 'failed' order by id desc limit 5`),
  ]);
  const h = hour.rows[0];
  const g = gen.rows[0];
  const total = (h?.done ?? 0) + (h?.failed ?? 0);
  return Response.json(
    {
      lastHour: { blocks: total, done: h?.done ?? 0, failed: h?.failed ?? 0, failureRate: total ? +((h?.failed ?? 0) / total).toFixed(3) : 0, avgBuildMs: h?.avg_ms ?? null, tokens: h?.tokens ?? 0 },
      generator: { paused: g?.paused ?? null, leaseActive: g?.lease_active ?? false, lastBlockAt: g?.last_block_at ?? null, tokensToday: g?.tokens_today ?? 0, dailyTokenBudget: dailyTokenBudget() },
      viewers: viewers.rows[0]?.n ?? 0,
      recentErrors: recentErrors.rows,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
