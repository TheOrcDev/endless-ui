"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const NEAR_BOTTOM_PX = 240;

const distanceFromBottom = () => document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);

/**
 * Keep the window pinned to the newest specimen while the viewer is near the
 * bottom. Scrolling up pauses following; `jumpToLive` resumes it.
 * `signal` should change whenever content grows (new block, more patches).
 */
export function useFollow(signal: unknown) {
  const [following, setFollowing] = useState(true);
  const followingRef = useRef(true);
  const programmatic = useRef(false);
  const firstScroll = useRef(true);

  useEffect(() => {
    const onScroll = () => {
      if (programmatic.current) return;
      const near = distanceFromBottom() < NEAR_BOTTOM_PX;
      if (near !== followingRef.current) {
        followingRef.current = near;
        setFollowing(near);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior) => {
    programmatic.current = true;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
    // Let the smooth scroll settle before user scrolls count again.
    window.setTimeout(() => (programmatic.current = false), behavior === "smooth" ? 700 : 50);
  }, []);

  useLayoutEffect(() => {
    if (!followingRef.current) return;
    // Land on the live edge instantly on first load; animate later arrivals.
    scrollToBottom(firstScroll.current || prefersReducedMotion() ? "auto" : "smooth");
    firstScroll.current = false;
  }, [signal, scrollToBottom]);

  // Specimens mount client-side and grow after the first paint; stay pinned.
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      if (followingRef.current) scrollToBottom("auto");
    });
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [scrollToBottom]);

  const jumpToLive = useCallback(() => {
    followingRef.current = true;
    setFollowing(true);
    scrollToBottom(prefersReducedMotion() ? "auto" : "smooth");
  }, [scrollToBottom]);

  return { following, jumpToLive };
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
