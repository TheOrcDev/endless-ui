"use client";

import { createRealtimeClient, type RealtimeClient } from "@neon/realtime/client";
// @neon/realtime-react has no "use client" directive: import it only from client modules.
import { RealtimeProvider } from "@neon/realtime-react";
import type { ReactNode } from "react";

import { liveParsers } from "@/lib/realtime/parsers";

/*
 * One client per URL for the lifetime of the page. Closing it from an effect
 * cleanup breaks under React StrictMode (dev mounts, unmounts and remounts,
 * reusing the same closed client), so it is intentionally never closed — the
 * socket goes away with the page.
 */
const clients = new Map<string, RealtimeClient>();
function clientFor(url: string) {
  let c = clients.get(url);
  if (!c) {
    c = createRealtimeClient({ url, parsers: liveParsers, logLevel: "warn" });
    clients.set(url, c);
  }
  return c;
}

export function RealtimeRoot({ url, children }: { url: string; children: ReactNode }) {
  return <RealtimeProvider client={clientFor(url)}>{children}</RealtimeProvider>;
}
