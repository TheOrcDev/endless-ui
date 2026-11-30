/**
 * Server side of shared component state: reading specs to validate writes,
 * upserting values, and the AI's shared script run. Everything here is
 * plain SQL through Drizzle; viewers receive the rows through Neon Realtime
 * (Q3 in lib/feed/queries.ts).
 */
import type { Spec } from "@json-render/core";
import { and, eq, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db/client";

import type { Json } from "./rules";

const { blocks, blockState } = schema;

export const SCRIPT_EL = "$script";
export const SCRIPT_KEY = "run";

export type ScriptStatus = "starting" | "playing" | "done" | "cancelled";

/** The shared script run for one block, stored as a block_state row everyone receives. */
export interface ScriptRun {
  status: ScriptStatus;
  /** Index of the step everyone should be showing (-1 while starting). */
  step: number;
  n: number;
  /** Public ids of the (up to three) viewers who report the steps' resulting values. */
  rep: string[];
}

export const isActiveRun = (r: ScriptRun | null | undefined) => r?.status === "starting" || r?.status === "playing";

// Finished specs never change, so a small per-instance cache saves a query per write.
const specs = new Map<number, Spec>();
const SPEC_CACHE = 64;

/** The spec of a finished block, or null if it isn't (or is no longer) done. */
export async function doneSpec(blockId: number): Promise<Spec | null> {
  const hit = specs.get(blockId);
  if (hit) return hit;
  const [row] = await getDb()
    .select({ status: blocks.status, spec: blocks.spec })
    .from(blocks)
    .where(eq(blocks.id, blockId))
    .limit(1);
  if (row?.status !== "done" || !row.spec) return null;
  const spec = row.spec as Spec;
  specs.set(blockId, spec);
  if (specs.size > SPEC_CACHE) specs.delete(specs.keys().next().value as number);
  return spec;
}

const upsert = (blockId: number, elKey: string, key: string, value: Json, setBy: string) =>
  getDb()
    .insert(blockState)
    .values({ block_id: blockId, el_key: elKey, key, value, set_by: setBy })
    .onConflictDoUpdate({ target: [blockState.block_id, blockState.el_key, blockState.key], set: { value, set_by: setBy } });

/** Stop the block's script for everyone if it's still running (a person took over). */
const cancelActiveRun = (blockId: number) =>
  getDb().execute(sql`
    update block_state set value = jsonb_set(value, '{status}', '"cancelled"')
     where block_id = ${blockId} and el_key = ${SCRIPT_EL} and key = ${SCRIPT_KEY}
       and value->>'status' in ('starting', 'playing')`);

/** A person's write: cancels the AI's run on that block (if any) and sets the value, atomically. */
export async function writePersonState(blockId: number, elKey: string, key: string, value: Json, pid: string) {
  const db = getDb();
  await db.batch([cancelActiveRun(blockId), upsert(blockId, elKey, key, value, pid)]);
}

/** A reporter's write of a value the AI's script produced. */
export async function writeScriptState(blockId: number, elKey: string, key: string, value: Json) {
  await upsert(blockId, elKey, key, value, "ai");
}

export async function readRun(blockId: number): Promise<ScriptRun | null> {
  const [row] = await getDb()
    .select({ value: blockState.value })
    .from(blockState)
    .where(and(eq(blockState.block_id, blockId), eq(blockState.el_key, SCRIPT_EL), eq(blockState.key, SCRIPT_KEY)))
    .limit(1);
  return (row?.value as ScriptRun | undefined) ?? null;
}

/**
 * Advance the run, unless someone cancelled it meanwhile (then nothing
 * changes and this returns false).
 */
export async function setRun(blockId: number, run: ScriptRun, { create = false } = {}): Promise<boolean> {
  const value = run as unknown as Json;
  if (create) {
    await upsert(blockId, SCRIPT_EL, SCRIPT_KEY, value, "ai");
    return true;
  }
  const res = await getDb().execute(sql`
    update block_state set value = ${JSON.stringify(value)}::jsonb
     where block_id = ${blockId} and el_key = ${SCRIPT_EL} and key = ${SCRIPT_KEY}
       and value->>'status' in ('starting', 'playing')
    returning 1`);
  return res.rows.length > 0;
}
