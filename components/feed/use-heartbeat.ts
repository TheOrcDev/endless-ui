"use client";

import { useEffect, useState } from "react";

import { viewerId } from "@/lib/client/viewer";

const INTERVAL_MS = 45_000;
/** No pointer, scroll, touch or key input for this long: the tab stops asking the AI to build. */
export const AWAY_AFTER_MS = 10 * 60_000;

/**
 * Should this tab send a heartbeat? Only while it's visible and someone used
 * it recently: a background tab, or a screen left on overnight, must not keep
 * the (paid) generator running. Pure, for tests.
 */
export function isWatching(s: { visible: boolean; lastInputAt: number; now: number }, awayAfterMs = AWAY_AFTER_MS): boolean {
  return s.visible && s.now - s.lastInputAt < awayAfterMs;
}

const INPUT_EVENTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Tell the server this tab is watching (wakes the generator) and read the
 * viewer count. Returns `away` when the tab is visible but idle, so the feed
 * can say why the wall went quiet.
 */
export function useHeartbeat(): { viewers: number | null; away: boolean } {
  const [viewers, setViewers] = useState<number | null>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    let lastInputAt = Date.now();
    let awayNow = false;
    const watching = () => isWatching({ visible: document.visibilityState === "visible", lastInputAt, now: Date.now() });
    const schedule = () => {
      window.clearTimeout(timer);
      if (!stopped) timer = window.setTimeout(tick, INTERVAL_MS + Math.random() * 10_000 - 5_000);
    };
    const beat = async () => {
      try {
        const res = await fetch("/api/heartbeat", { method: "POST", cache: "no-store", body: JSON.stringify({ viewerId: viewerId() }) });
        if (res.ok) setViewers(((await res.json()) as { viewers: number }).viewers);
      } catch {
        // offline or server hiccup: try again next tick
      }
    };
    const tick = async () => {
      if (watching()) await beat();
      else if (document.visibilityState === "visible" && !awayNow) {
        awayNow = true;
        setAway(true);
      }
      schedule();
    };
    // Coming back (input after being away, or the tab shown again) beats at once.
    const resume = () => {
      if (!awayNow) return;
      awayNow = false;
      setAway(false);
      void beat();
      schedule();
    };
    let lastMark = 0;
    const onInput = () => {
      const now = Date.now();
      if (now - lastMark < 1_000) return; // pointermove fires constantly
      lastMark = now;
      lastInputAt = now;
      resume();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      // Switching to the tab counts as input: someone is looking.
      lastInputAt = Date.now();
      awayNow = true; // force an immediate beat, as before
      resume();
    };
    void beat();
    schedule();
    for (const e of INPUT_EVENTS) window.addEventListener(e, onInput, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      for (const e of INPUT_EVENTS) window.removeEventListener(e, onInput);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return { viewers, away };
}
