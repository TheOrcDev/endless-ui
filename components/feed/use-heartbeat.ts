"use client";

import { useEffect, useState } from "react";

const KEY = "endless-ui:viewer";
const INTERVAL_MS = 45_000;

function viewerId() {
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID().replace(/-/g, "");
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

/** Tell the server this tab is watching (wakes the generator) and read the viewer count. */
export function useHeartbeat() {
  const [viewers, setViewers] = useState<number | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    const beat = async () => {
      try {
        const res = await fetch("/api/heartbeat", { method: "POST", cache: "no-store", body: JSON.stringify({ viewerId: viewerId() }) });
        if (res.ok) setViewers(((await res.json()) as { viewers: number }).viewers);
      } catch {
        // offline or server hiccup: try again next tick
      }
      if (!stopped) timer = window.setTimeout(beat, INTERVAL_MS + Math.random() * 10_000 - 5_000);
    };
    const onVisible = () => document.visibilityState === "visible" && (window.clearTimeout(timer), void beat());
    void beat();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return viewers;
}
