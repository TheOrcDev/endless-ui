import { upgradeWebSocket } from "@vercel/functions";

import { attachSocket, multiplayerEnabled, originAllowed, VIEWER_ID } from "@/lib/presence/server";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

// Each socket lives until just before this, then the client reconnects (lib/presence/server.ts).
export const maxDuration = 300;

const noStore = { "Cache-Control": "no-store" };
// A tab opens one socket, plus one per ~280 s rotation or network blip.
const limit = createRateLimiter({ capacity: 12, refillPerSec: 0.2 });

/**
 * Presence socket: live cursors, click ripples, drag previews and who's
 * online. Ephemeral only — nothing here is stored. Shared component state
 * goes through /api/state and Neon Realtime instead.
 */
export async function GET(req: Request) {
  if (!multiplayerEnabled()) return Response.json({ error: "multiplayer is off" }, { status: 503, headers: noStore });
  if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return Response.json({ error: "expected a WebSocket upgrade" }, { status: 426, headers: { ...noStore, Upgrade: "websocket" } });
  }
  if (!originAllowed(req.headers.get("origin"), req.headers.get("host"))) return Response.json({ error: "origin not allowed" }, { status: 403, headers: noStore });
  if (!limit(clientIp(req))) return Response.json({ error: "slow down" }, { status: 429, headers: { ...noStore, "Retry-After": "10" } });
  const viewerId = new URL(req.url).searchParams.get("v") ?? "";
  if (!VIEWER_ID.test(viewerId)) return Response.json({ error: "invalid viewer" }, { status: 400, headers: noStore });

  try {
    return await upgradeWebSocket((ws) => attachSocket(ws, viewerId), { maxPayload: 4096 });
  } catch (err) {
    // `next dev` has no WebSocket upgrade: run `pnpm dev:presence` and set PRESENCE_URL (see README).
    console.warn(`[presence] upgrade failed: ${String(err)}`);
    return Response.json({ error: "WebSocket upgrades aren't available here" }, { status: 501, headers: noStore });
  }
}
