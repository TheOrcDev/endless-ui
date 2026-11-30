/**
 * The process-wide presence hub and how a `ws` socket joins it. Shared by
 * the Vercel WebSocket route (app/api/presence) and the local dev server
 * (scripts/presence-server.ts). Never imported by client code.
 */
import { randomUUID } from "node:crypto";

import type { WebSocket } from "ws";

import { memoryBus, postgresBus } from "./bus";
import { type Bus, Hub } from "./hub";

/** Close each socket a little before the function's maxDuration (300 s), so the client reconnects cleanly. */
export const SOCKET_LIFETIME_MS = 280_000;
/** Close code meaning "please reconnect right away". */
export const ROTATE_CODE = 4000;
const PING_MS = 25_000;
/** Stop the hub (and its Postgres connection) once no socket has been here this long. */
const IDLE_STOP_MS = 30_000;

export const VIEWER_ID = /^[a-zA-Z0-9_-]{8,64}$/;

export function multiplayerEnabled() {
  return (process.env.MULTIPLAYER ?? "on").toLowerCase() !== "off";
}

let hub: Hub | null = null;
let bus: Bus | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function getHub(): Hub {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (hub) return hub;
  const url = process.env.DATABASE_URL_UNPOOLED;
  const instanceId = randomUUID().slice(0, 8);
  if (!url) console.warn("[presence] DATABASE_URL_UNPOOLED is not set: cursors only reach sockets on this instance");
  bus = url ? postgresBus(url) : memoryBus();
  hub = new Hub({ bus, instanceId, log: (m) => console.warn(`[presence ${instanceId}] ${m}`) });
  hub.start();
  return hub;
}

/** Once the last socket has gone for a while, stop the hub and close its Postgres connection. */
function scheduleIdleStop() {
  if (!hub || hub.size > 0) return;
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (!hub || hub.size > 0) return;
    hub.stop();
    void bus?.close?.();
    hub = null;
    bus = null;
  }, IDLE_STOP_MS);
}

/** Join an open `ws` socket to the hub for its lifetime. */
export function attachSocket(ws: WebSocket, viewerId: string, lifetimeMs = SOCKET_LIFETIME_MS) {
  const h = getHub();
  const conn = h.connect(
    {
      send: (d) => ws.readyState === ws.OPEN && ws.send(d),
      close: (code, reason) => ws.close(code, reason),
      get bufferedAmount() {
        return ws.bufferedAmount;
      },
    },
    viewerId,
  );
  let alive = true;
  const ping = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, PING_MS);
  const rotate = setTimeout(() => ws.close(ROTATE_CODE, "rotate"), lifetimeMs);
  ws.on("pong", () => (alive = true));
  ws.on("message", (data, isBinary) => {
    alive = true;
    if (!isBinary) conn.onMessage(data.toString());
  });
  let closed = false;
  const done = () => {
    if (closed) return;
    closed = true;
    clearInterval(ping);
    clearTimeout(rotate);
    conn.close();
    scheduleIdleStop();
  };
  ws.on("close", done);
  ws.on("error", done);
}

/**
 * Only let our own pages open sockets (cross-site pages could otherwise
 * puppet visitors' cursors). Same host always passes; extra origins come
 * from PRESENCE_ALLOWED_ORIGINS (comma-separated), e.g. the local dev app.
 */
export function originAllowed(origin: string | null, host: string | null) {
  if (!origin) return false;
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (host && o.host === host) return true;
  const extra = (process.env.PRESENCE_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return extra.includes(o.origin);
}
