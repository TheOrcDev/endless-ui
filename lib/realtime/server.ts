import "server-only";

import { createRealtime } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";

export function databaseName() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, "")) || "neondb";
}

export function realtimeUrl() {
  const url = process.env.NEON_REALTIME_URL;
  if (!url) throw new Error("NEON_REALTIME_URL is not set");
  return url;
}

let realtime: ReturnType<typeof create> | undefined;
function create() {
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!secret) throw new Error("NEON_REALTIME_SECRET is not set");
  return createRealtime({
    secret,
    db: databaseName(),
    adapter: drizzleAdapter(),
    debugMode: process.env.NODE_ENV === "development",
  });
}

export const getRealtime = () => (realtime ??= create());
