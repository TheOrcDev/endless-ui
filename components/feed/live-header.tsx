"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/** Matches NAV_STATUS_ID in components/site-nav.tsx (a server file, so not imported here). */
const NAV_STATUS_ID = "site-nav-status";

const noop = () => () => {};

/**
 * The wall's live status (Realtime state, people online, blocks on the wall),
 * shown in the site nav's right-hand slot once the feed hydrates.
 */
export function LiveHeader({ status, viewers, count }: { status: string; viewers: number | null; count: number }) {
  const live = status === "live" || status === "polling";
  // The slot is server-rendered HTML, so it exists by the time the feed hydrates.
  const slot = useSyncExternalStore(
    noop,
    () => document.getElementById(NAV_STATUS_ID),
    () => null,
  );
  const body = (
    <div className="live-status text-nav flex items-center gap-2 whitespace-nowrap text-muted-foreground sm:gap-3">
      <span className="flex items-center gap-1.5" title={`Realtime: ${status}`}>
        <span className="live-dot" data-live={live ? "" : undefined} aria-hidden="true" />
        {status === "polling" ? "live (polling)" : live ? "live" : status}
      </span>
      {viewers != null && <span>{viewers} online</span>}
      <span className="hidden sm:inline">{count} on the wall</span>
    </div>
  );
  return slot ? createPortal(body, slot) : null;
}
