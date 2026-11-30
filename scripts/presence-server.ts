/**
 * Local presence server. `next dev` can't upgrade WebSockets (only the Vercel
 * runtime can), so in development the cursors socket runs here instead, on
 * the same hub code as app/api/presence/route.ts.
 *
 *   pnpm dev:presence            # ws://localhost:3001/api/presence
 *   PORT=3002 pnpm dev:presence  # a second "instance" (cursors cross via Postgres NOTIFY)
 *
 * Point the app at it with PRESENCE_URL=ws://localhost:3001/api/presence in
 * .env.local. Uses DATABASE_URL_UNPOOLED for the bus when set.
 */
import { createServer } from "node:http";

import { config } from "dotenv";
import { WebSocketServer } from "ws";

config({ path: ".env.local", quiet: true });

async function main() {
  const { attachSocket, multiplayerEnabled, VIEWER_ID } = await import("../lib/presence/server");
  const port = Number(process.env.PORT ?? 3001);
  const lifetime = Number(process.env.SOCKET_LIFETIME_MS) || undefined;
  const server = createServer((_req, res) => {
    res.writeHead(426, { "Content-Type": "text/plain" }).end("expected a WebSocket upgrade\n");
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    const v = url.searchParams.get("v") ?? "";
    if (url.pathname !== "/api/presence" || !VIEWER_ID.test(v) || !multiplayerEnabled()) {
      socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => attachSocket(ws, v, lifetime));
  });
  server.listen(port, () => console.log(`presence: ws://localhost:${port}/api/presence${process.env.DATABASE_URL_UNPOOLED ? " (Postgres bus)" : " (memory bus)"}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
