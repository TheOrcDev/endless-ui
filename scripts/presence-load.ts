/**
 * M6.0 spike: N synthetic viewers move cursors on one card at ~10 Hz,
 * spread round-robin across one or more presence servers (so cursors must
 * cross instances via the bus). One probe viewer encodes the send time in
 * its x coordinate; every other viewer measures how long it took to arrive.
 *
 *   PRESENCE_URLS=ws://localhost:3001/api/presence,ws://localhost:3002/api/presence \
 *     pnpm tsx scripts/presence-load.ts 10 50 200
 *
 * Env: SECONDS (per run, default 20), ORIGIN (sent as the Origin header).
 */
import WebSocket from "ws";

const urls = (process.env.PRESENCE_URLS ?? "ws://localhost:3001/api/presence").split(",").map((s) => s.trim());
const seconds = Number(process.env.SECONDS ?? 20);
const BLOCK = 1;

interface Stats {
  lat: number[];
  bytes: number;
  frames: number;
  reconnects: number;
  errors: number;
  maxRoster: number;
}

const pct = (xs: number[], p: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

async function run(n: number) {
  const stats: Stats = { lat: [], bytes: 0, frames: 0, reconnects: 0, errors: 0, maxRoster: 0 };
  const socks: WebSocket[] = [];
  let probePid = "";
  let stopping = false;

  const open = (i: number) =>
    new Promise<WebSocket>((resolve) => {
      const viewerId = `load${String(i).padStart(6, "0")}${Math.random().toString(36).slice(2, 10)}`;
      const url = `${urls[i % urls.length]}?v=${viewerId}`;
      const connect = (first: boolean) => {
        const ws = new WebSocket(url, { headers: process.env.ORIGIN ? { Origin: process.env.ORIGIN } : {} });
        ws.on("open", () => {
          ws.send(JSON.stringify({ t: "v", ids: [BLOCK] }));
          socks[i] = ws;
          if (first) resolve(ws);
        });
        ws.on("message", (raw) => {
          const s = raw.toString();
          if (i !== 0) stats.bytes += s.length;
          const m = JSON.parse(s);
          if (m.t === "hi" && i === 0) probePid = m.id;
          if (m.t === "r") stats.maxRoster = Math.max(stats.maxRoster, m.n);
          if (m.t === "f" && i !== 0) {
            stats.frames++;
            for (const [pid, b, x] of m.c ?? []) {
              if (pid === probePid && b === BLOCK) stats.lat.push((Date.now() - x + 10_000) % 10_000);
            }
          }
        });
        ws.on("error", () => stats.errors++);
        ws.on("close", () => {
          if (stopping) return;
          stats.reconnects++;
          setTimeout(() => connect(false), 200);
        });
      };
      connect(true);
    });

  const t0 = Date.now();
  for (let i = 0; i < n; i += 25) await Promise.all(Array.from({ length: Math.min(25, n - i) }, (_, k) => open(i + k)));
  const connectMs = Date.now() - t0;

  // Everyone wanders at ~10 Hz; the probe's x is the send time (mod 10 s).
  const timers = socks.map((_, i) =>
    setInterval(() => {
      const ws = socks[i];
      if (ws?.readyState !== WebSocket.OPEN) return;
      const x = i === 0 ? Date.now() % 10_000 : Math.floor(Math.random() * 10_000);
      ws.send(JSON.stringify({ t: "c", b: BLOCK, x, y: Math.floor(Math.random() * 10_000) }));
    }, 100),
  );
  const bytesBefore = stats.bytes;
  await new Promise((r) => setTimeout(r, seconds * 1000));
  timers.forEach(clearInterval);
  stopping = true;
  socks.forEach((s) => s.close());

  const perViewerKBs = (stats.bytes - bytesBefore) / Math.max(1, n - 1) / seconds / 1024;
  console.log(
    JSON.stringify({
      viewers: n,
      servers: urls.length,
      connect_ms: connectMs,
      probe_samples: stats.lat.length,
      latency_p50_ms: pct(stats.lat, 50),
      latency_p95_ms: pct(stats.lat, 95),
      egress_kb_s_per_viewer: Number(perViewerKBs.toFixed(1)),
      max_roster: stats.maxRoster,
      reconnects: stats.reconnects,
      errors: stats.errors,
    }),
  );
  // Let this run's people leave (leave grace + roster TTL) before the next one starts.
  await new Promise((r) => setTimeout(r, Number(process.env.GAP_MS ?? 12_000)));
}

async function main() {
  const sizes = process.argv.slice(2).map(Number).filter(Boolean);
  for (const n of sizes.length ? sizes : [10]) await run(n);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
