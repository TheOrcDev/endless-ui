"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

/** Long enough that passing over the lockup doesn't flash the menu open. */
const OPEN_DELAY_MS = 80;
/** Long enough to cross the gap between the lockup and the menu. */
const CLOSE_DELAY_MS = 200;

const isMouse = (event: PointerEvent) => event.pointerType === "mouse";

/**
 * Open state for a menu that also opens on hover. A mouse resting on any
 * element given `hoverProps` opens it, and leaving all of them closes it,
 * unless it was opened by a click or a key, which pins it open until the
 * usual Escape, outside click, or item choice. Touch only opens it on tap.
 */
export const useHoverMenu = () => {
  const [open, setOpen] = useState(false);
  const openedByHover = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const cancel = () => clearTimeout(timer.current);
  // Drop a pending open or close when the lockup unmounts.
  useEffect(() => () => clearTimeout(timer.current), []);

  const schedule = (next: boolean, delay: number) => {
    cancel();
    timer.current = setTimeout(() => {
      openedByHover.current = next;
      setOpen(next);
    }, delay);
  };

  const hoverProps = {
    onPointerEnter: (event: PointerEvent) => {
      if (!isMouse(event)) {
        return;
      }
      if (open) {
        cancel();
      } else {
        schedule(true, OPEN_DELAY_MS);
      }
    },
    onPointerLeave: (event: PointerEvent) => {
      if (isMouse(event) && (openedByHover.current || !open)) {
        schedule(false, CLOSE_DELAY_MS);
      }
    },
  };

  const handleOpenChange = (next: boolean, details: { reason: string }) => {
    cancel();
    // A click on the chevron while hovering pins the menu open instead of
    // closing it out from under the pointer.
    if (!next && details.reason === "trigger-press" && openedByHover.current) {
      openedByHover.current = false;
      return;
    }
    openedByHover.current = false;
    setOpen(next);
  };

  // No focus bookkeeping: a UI SDK menu opened by hover never takes focus,
  // so closing it by hover has none to give back.
  return { handleOpenChange, hoverProps, open };
};
