/**
 * Buses that carry presence ticks between server instances.
 *
 * - `memoryBus()`: in-process, for tests and a single local dev server.
 * - `postgresBus()`: Postgres LISTEN/NOTIFY over a direct (unpooled) Neon
 *   connection. No rows are written: NOTIFY is fire-and-forget, so Postgres
 *   load is about (instances × 10 ticks/s), not (users × moves/s).
 */
import type { Bus } from "./hub";

export const PRESENCE_CHANNEL = "endless_presence";

/** Every subscriber of the same `memoryBus` group sees every publish (like NOTIFY). */
export function memoryBus(group: Set<(p: string) => void> = new Set()): Bus {
  return {
    publish(p) {
      for (const fn of group) queueMicrotask(() => fn(p));
    },
    subscribe(fn) {
      group.add(fn);
      return () => group.delete(fn);
    },
  };
}

interface PgLike {
  connect(): Promise<unknown>;
  query(sql: string, params?: unknown[]): Promise<unknown>;
  on(evt: "notification", fn: (m: { channel: string; payload?: string }) => void): unknown;
  on(evt: "error" | "end", fn: (e?: unknown) => void): unknown;
  end(): Promise<void>;
}

/**
 * LISTEN/NOTIFY bus. One connection per instance, opened lazily and
 * reconnected with backoff. While it's down, publishes are dropped (cursors
 * are ephemeral) and local sockets still see each other.
 */
export function postgresBus(url: string, log: (m: string) => void = console.warn): Bus {
  const listeners = new Set<(p: string) => void>();
  let client: PgLike | null = null;
  let connecting: Promise<PgLike | null> | null = null;
  let closed = false;
  let backoff = 500;

  const open = async (): Promise<PgLike | null> => {
    const { Client, neonConfig } = await import("@neondatabase/serverless");
    // The `ws` package is the tested path in Node (also what upgradeWebSocket uses).
    neonConfig.webSocketConstructor = (await import("ws")).default;
    const c = new Client(url) as unknown as PgLike;
    const reset = (why: unknown) => {
      if (client === c) client = null;
      if (closed) return;
      log(`presence bus: connection lost (${String(why ?? "end")}), retrying in ${backoff} ms`);
      setTimeout(() => void ensure(), backoff);
      backoff = Math.min(backoff * 2, 15_000);
    };
    c.on("error", reset);
    c.on("end", reset);
    c.on("notification", (m) => {
      if (m.channel !== PRESENCE_CHANNEL || !m.payload) return;
      for (const fn of listeners) fn(m.payload);
    });
    await c.connect();
    await c.query(`LISTEN ${PRESENCE_CHANNEL}`);
    backoff = 500;
    return c;
  };

  const ensure = () => {
    if (client || closed) return Promise.resolve(client);
    connecting ??= open()
      .then((c) => (client = c))
      .catch((e) => {
        log(`presence bus: connect failed (${String(e)}), retrying in ${backoff} ms`);
        if (!closed) setTimeout(() => void ensure(), backoff);
        backoff = Math.min(backoff * 2, 15_000);
        return null;
      })
      .finally(() => (connecting = null));
    return connecting;
  };

  return {
    async publish(p) {
      // Cursors are ephemeral: while (re)connecting, drop rather than queue stale positions.
      if (!client) {
        void ensure();
        return;
      }
      await client.query("select pg_notify($1, $2)", [PRESENCE_CHANNEL, p]);
    },
    subscribe(fn) {
      listeners.add(fn);
      void ensure();
      return () => listeners.delete(fn);
    },
    async close() {
      closed = true;
      const c = client;
      client = null;
      await c?.end().catch(() => {});
    },
  };
}
