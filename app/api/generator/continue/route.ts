import { after } from "next/server";

import { isAuthorized, triggerContinue } from "@/lib/generator/handoff";
import { claimLease } from "@/lib/generator/lease";
import { runLoop } from "@/lib/generator/loop";

// Keep in sync with LOOP_MAX_DURATION_S.
export const maxDuration = 300;

/** Secret-protected: a generator that ran out of time hands off to a fresh invocation. */
export async function POST(req: Request) {
  if (!isAuthorized(req)) return new Response("Unauthorized", { status: 401 });
  const lease = await claimLease();
  if (!lease) return Response.json({ started: false, reason: "lease held or paused" }, { status: 409 });
  after(() => runLoop(lease, { onHandoff: triggerContinue }).then(() => undefined));
  return Response.json({ started: true }, { status: 202 });
}
