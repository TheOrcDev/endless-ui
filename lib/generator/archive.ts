import type { Spec } from "@json-render/core";
import { sql } from "drizzle-orm";

import { REPLAY_MODEL_ID } from "@/lib/ai/model";
import { getDb } from "@/lib/db/client";
import { FEED_WINDOW } from "@/lib/feed/queries";

/**
 * The archive: specimens the AI already built, replayed for free between new
 * builds (and whenever the AI is out of budget or the gateway is down).
 * A replayed block is a new row whose `model` is `archive:<original model>`,
 * so the card can say where it came from.
 */
export const ARCHIVE_PREFIX = "archive:";

export const isArchiveModel = (model: string | null | undefined) => !!model && model.startsWith(ARCHIVE_PREFIX);
export const archiveModelId = (original: string) => `${ARCHIVE_PREFIX}${original}`;
/** The model that really built it: `archive:claude-opus-5-5` → `claude-opus-5-5`. */
export const originalModel = (model: string) => (isArchiveModel(model) ? model.slice(ARCHIVE_PREFIX.length) : model);

/** AI-built originals kept for the archive (housekeeping keeps at least this many, besides the wall). */
export const ARCHIVE_KEEP = 500;

/** Replay an archived specimen as every Nth block (`ARCHIVE_EVERY`, default 2 = every other; 0 or 1 = only as a fallback). */
export function archiveEvery(): number {
  const raw = process.env.ARCHIVE_EVERY;
  const n = raw === undefined || raw.trim() === "" ? 2 : Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 2;
}

/**
 * Is it the archive's turn? `recentModels` is newest first. With N = 2 the
 * wall alternates; with N = 3 it's two new AI builds, then one replay.
 */
export function archiveTurn(recentModels: readonly string[], every = archiveEvery()): boolean {
  if (every < 2) return false;
  let fresh = 0;
  for (const m of recentModels) {
    if (isArchiveModel(m)) break;
    fresh++;
    if (fresh >= every - 1) return true;
  }
  return false;
}

export type ArchiveCandidate = {
  id: number;
  component: string;
  style: string;
  style_label: string | null;
  prompt: string;
  model: string;
  spec: Spec & { brief?: unknown; script?: unknown };
  build_ms: number | null;
};

/** Pick from candidates (random order): avoid the components and styles just shown. Pure, for tests. */
export function chooseArchive(candidates: readonly ArchiveCandidate[], recent: readonly { component: string; style: string }[]): ArchiveCandidate | null {
  const comps = new Set(recent.slice(0, 6).map((r) => r.component));
  const styles = new Set(recent.slice(0, 10).map((r) => r.style));
  return candidates.find((c) => !comps.has(c.component) && !styles.has(c.style)) ?? candidates.find((c) => !comps.has(c.component)) ?? candidates[0] ?? null;
}

/**
 * A random AI-built original that isn't on the wall now, preferring ones not
 * replayed recently, or null when there is none yet (a fresh database).
 */
export async function pickArchive(recent: readonly { component: string; style: string }[]): Promise<ArchiveCandidate | null> {
  const res = await getDb().execute<ArchiveCandidate>(sql`
    with wall as (
      select id, spec from blocks where status in ('building', 'done') order by id desc limit ${FEED_WINDOW}
    ), replayed as (
      select (spec->>'archivedFrom')::bigint as id from blocks
       where status = 'done' and model like ${ARCHIVE_PREFIX + "%"} and spec->>'archivedFrom' is not null
    )
    select id::int, component, style, style_label, prompt, model, spec, build_ms
      from blocks
     where status = 'done' and spec is not null
       and model <> ${REPLAY_MODEL_ID} and model not like ${ARCHIVE_PREFIX + "%"}
       and id < (select coalesce(min(id), 0) from wall)
     -- Prefer specimens not replayed lately; fall back to them once every original has had a turn.
     order by (id in (select id from replayed where id is not null)), random()
     limit 40`);
  return chooseArchive(res.rows, recent);
}
