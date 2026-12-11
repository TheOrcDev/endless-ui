import { applySpecStreamPatch, parseSpecStreamLine, type Spec } from "@json-render/core";

import { createCompactTranslator } from "@/lib/ai/compact-format";
import { getDb, schema } from "@/lib/db/client";
import type { OutputFormat } from "./prompt";

export interface PatchWriteResult {
  spec: Spec;
  lines: number;
  rawChars: number;
}

/**
 * Consume a model's text stream, keep only valid SpecStream patch lines, and
 * append them to `block_patches` in batches (one INSERT per `flushMs`, default 500 ms), so
 * every viewer receives small deltas instead of full-spec rewrites.
 */
export async function writePatchesFromStream(
  blockId: number,
  textStream: AsyncIterable<string>,
  opts: { flushMs?: number; onFlush?: () => Promise<void> | void; format?: OutputFormat } = {},
): Promise<PatchWriteResult> {
  const flushMs = opts.flushMs ?? 500;
  const spec = { root: "", elements: {} } as unknown as Spec;
  let carry = "";
  let seq = 0;
  let rawChars = 0;
  let pending: { block_id: number; seq: number; line: string }[] = [];
  let lastFlush = Date.now();

  const acceptPatch = (raw: string) => {
    const line = raw.trim();
    if (!line.startsWith("{")) return; // skip prose / code fences
    const patch = parseSpecStreamLine(line);
    if (!patch) return;
    applySpecStreamPatch(spec as unknown as Record<string, unknown>, patch);
    pending.push({ block_id: blockId, seq: seq++, line });
  };
  // Compact lines become ordinary patch lines, so viewers and storage see no difference.
  const translate = opts.format === "compact" ? createCompactTranslator() : null;
  const accept = translate ? (raw: string) => translate(raw).forEach(acceptPatch) : acceptPatch;

  const flush = async () => {
    lastFlush = Date.now();
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    await getDb().insert(schema.blockPatches).values(batch);
    await opts.onFlush?.();
  };

  for await (const chunk of textStream) {
    rawChars += chunk.length;
    carry += chunk;
    const parts = carry.split("\n");
    carry = parts.pop() ?? "";
    parts.forEach(accept);
    if (Date.now() - lastFlush >= flushMs) await flush();
  }
  accept(carry);
  await flush();

  return { spec, lines: seq, rawChars };
}

export { compileLines } from "@/lib/ai/spec-stream";
