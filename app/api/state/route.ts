import { publicId } from "@/lib/presence/identity";
import { multiplayerEnabled, VIEWER_ID } from "@/lib/presence/server";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { checkStateWrite } from "@/lib/state/rules";
import { doneSpec, isActiveRun, readRun, writePersonState, writeScriptState } from "@/lib/state/store";

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { ...noStore, ...extra } });

// Writes are debounced on the client (one per control per ~250 ms), so these leave room for fast clicking.
const byIp = createRateLimiter({ capacity: 40, refillPerSec: 8 });
const byViewer = createRateLimiter({ capacity: 20, refillPerSec: 4 });

/**
 * Set one control of one finished specimen for everyone (shared component
 * state). The value is checked against the block's stored spec, so only
 * values the specimen offers are accepted. Viewers receive the result
 * through Neon Realtime (Q3), not from this response.
 *
 * `script: true` marks a reporter tab posting what the AI's shared script
 * just did; those don't cancel the script. Every other write does.
 */
export async function POST(req: Request) {
  if (!multiplayerEnabled()) return json({ error: "multiplayer is off" }, 503);
  if (!byIp(clientIp(req))) return json({ error: "slow down" }, 429, { "Retry-After": "5" });
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid body" }, 400);
  }
  const { viewerId, blockId, el, key, value, script } = body;
  if (typeof viewerId !== "string" || !VIEWER_ID.test(viewerId)) return json({ error: "invalid viewerId" }, 400);
  if (!Number.isInteger(blockId) || (blockId as number) <= 0) return json({ error: "invalid blockId" }, 400);
  if (typeof el !== "string" || typeof key !== "string" || !("value" in body)) return json({ error: "invalid write" }, 400);
  if (!byViewer(viewerId)) return json({ error: "slow down" }, 429, { "Retry-After": "5" });

  const id = blockId as number;
  const spec = await doneSpec(id);
  if (!spec) return json({ error: "block isn't on the wall" }, 404);
  const check = checkStateWrite(spec, el, key, value);
  if (!check.ok) return json({ error: check.error }, 422);

  const pid = publicId(viewerId);
  if (script === true) {
    const run = await readRun(id);
    // "done" too: the last step's report can land just after the run finishes.
    if (!run || !(isActiveRun(run) || run.status === "done") || !run.rep.includes(pid)) return json({ error: "not a reporter for this script" }, 409);
    await writeScriptState(id, el, key, check.value);
  } else {
    await writePersonState(id, el, key, check.value, pid);
  }
  return json({ ok: true });
}
