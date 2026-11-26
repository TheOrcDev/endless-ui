import { after } from "next/server";

import { triggerContinue } from "@/lib/generator/handoff";
import { claimLease } from "@/lib/generator/lease";
import { runLoop } from "@/lib/generator/loop";
import { touchHeartbeat } from "@/lib/generator/viewers";

// The generator loop may run inside this invocation (via after()).
export const maxDuration = 300;

const VIEWER_ID = /^[a-zA-Z0-9_-]{8,64}$/;
const noStore = { "Cache-Control": "no-store" };

/**
 * Viewer heartbeat (every ~45 s per tab). Records presence, returns the live
 * viewer count, and wakes the generator if nobody holds the lease. The lease
 * makes this safe under any number of concurrent viewers.
 */
export async function POST(req: Request) {
  let viewerId: unknown;
  try {
    ({ viewerId } = (await req.json()) as { viewerId?: unknown });
  } catch {
    return Response.json({ error: "invalid body" }, { status: 400, headers: noStore });
  }
  if (typeof viewerId !== "string" || !VIEWER_ID.test(viewerId)) {
    return Response.json({ error: "invalid viewerId" }, { status: 400, headers: noStore });
  }

  const viewers = await touchHeartbeat(viewerId);
  const lease = await claimLease();
  if (lease) after(() => runLoop(lease, { onHandoff: triggerContinue }).then(() => undefined));
  return Response.json({ viewers, woke: Boolean(lease) }, { headers: noStore });
}
