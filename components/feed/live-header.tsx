"use client";

import { OnlineFaces } from "./presence/presence";

export function LiveHeader({ status, viewers, count }: { status: string; viewers: number | null; count: number }) {
  const live = status === "live" || status === "polling";
  return (
    <header className="live-header">
      <div className="flex items-baseline gap-3">
        <h1 className="font-mono text-lg font-semibold tracking-tight">Endless UI</h1>
        <span className="hidden text-xs text-muted-foreground sm:inline">AI builds UI components with ui-sdk, forever.</span>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5" title={`Realtime: ${status}`}>
          <span className="live-dot" data-live={live ? "" : undefined} aria-hidden="true" />
          {status === "polling" ? "live (polling)" : live ? "live" : status}
        </span>
        <OnlineFaces />
        {viewers != null && <span>{viewers} online</span>}
        <span className="hidden sm:inline">{count} on the wall</span>
      </div>
    </header>
  );
}
